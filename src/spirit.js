// Kunlun • ivory, malachite, gilt bronze and pale cloud.
(() => {
  'use strict';
  const ink='#142e43',pine='#16535d',jade='#199a94',aqua='#69efe0',mist='#bdfff4',
    paper='#fff9df',white='#fffefa',shade='#8eb9c3',gold='#f9be56',sun='#fff3ad',
    bronze='#ad672f',violet='#675296',peach='#f597a3',tau=2*Math.PI,{sin,cos}=Math;
  let dye,deep,key;
  const paths=new Map();
  function p(shape,fill,stroke=ink,w=1) {
    const c=Art.brush.ctx;
    let path=paths.get(shape);
    if (!path) { path=new Path2D(shape); paths.set(shape,path); }
    if (fill) { c.fillStyle=fill; c.fill(path); }
    if (stroke) { c.strokeStyle=stroke; c.lineWidth=w; c.stroke(path); }
  }
  function oval(x,y,rx,ry,fill,stroke,w=1) {
    const c=Art.brush.ctx;
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,tau);
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}
  }
  function line(color,w,...pts) {
    const c=Art.brush.ctx;
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.stroke();
  }
  function at(x,y,s,a,draw,sy=s) {
    const c=Art.brush.ctx;
    c.save();c.translate(x,y);if(a)c.rotate(a);c.scale(s,sy);draw();c.restore();
  }
  function both(draw) { draw(1); at(0,0,-1,0,()=>draw(-1),1); }
  function fade(x,y,u,v,...colors) {
    const c=Art.brush.ctx;
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g;
  }
  function light(x,y,r,key=aqua,level=.5) {
    const c=Art.brush.ctx;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,key);g.addColorStop(.42,key+'aa');g.addColorStop(1,key+'00');
    c.save();c.globalAlpha*=level;oval(x,y,r,r,g);c.restore();
  }
  function star(x,y,r,key=sun) {
    at(x,y,r,0,()=>p('M0 -1.4Q.05 -.13 .95 0Q.05 .1 0 1.4Q-.05 .12 -.95 0Q-.08 -.13 0 -1.4Z',key,null));
  }
  function jewel(x,y,s,key=dye) {
    at(x,y,s,0,()=>{
      p('M0 -7L5 0L0 7L-5 0Z',gold,ink,1.35);
      p('M0 -5L3.4 0L0 5L-3.4 0Z',key,null);
      p('M-3.4 0L0 -5V0Z',white,null);
      p('M3.4 0L0 5V0Z','#10284388',null);
    });
  }
  function stream() {
    p('M0 0Q-4 -11 -10 -6Q-16 0 -22 -4Q-32 -12 -35 -3Q-35 -9 -29 -10Q-25 -11 -20 -8Q-16 -6 -12 -11Q-4 -19 0 -9Z',dye,pine,1);
    p('M-23 -7Q-17 -4 -11 -9Q-6 -14 -2 -10',null,sun,.95);
  }
  function cloud(x,y,s,dir=1) {
    at(x,y,s*dir,0,()=>{
      p('M-30 3Q-23 -2 -14 0C-18 -9 -6 -12 -3 -6C0 -16 16 -14 15 -4C20 -7 25 -4 23 0L36 1C25 7 8 4 4 7C-2 10 -11 7 -11 5Q-20 7 -30 3Z',
        fade(0,-10,0,8,white,'#defdedd9','#9ad9dac0'),pine,.95);
      p('M-25 3Q-22 2 -13 3C-1 4 -8 -6 -11 -2M-4 3C-5 -12 14 -11 10 -3C8 1 3 -3 6 -4M2 5Q7 1 18 2',
        null,'#68aaa8',1.25);
    },s);
  }
  function petal(rose=false) {
    p('M0 0Q-12 -10 0 -24Q12 -10 0 0Z',fade(-4,-23,5,-3,white,rose?'#ffccd1':mist,rose?peach:jade),pine,.95);
    p('M0 -21L1 -7L0 -2L-1 -7Z',white,null);
  }
  function lotus(x,y,s,open=1) {
    at(x,y,s,0,()=>{
      both(()=>{
        at(0,1,.92,1.51*open,()=>petal());
        at(0,0,1.02,1.04*open,()=>petal());
        at(0,0,1.07,.60*open,()=>petal(true));
      });
      petal(true);
      both(()=>at(0,1,.73,1.19*open,()=>petal(true)));
      at(0,2,.59,0,()=>petal());
      jewel(0,0,.74);
    });
  }
  function ring(x,y,r,phase,count=8) {
    oval(x,y,r,r,null,ink,2.7);
    oval(x,y,r,r,null,gold,1.45);
    oval(x,y,r-2.7,r-2.7,null,sun,.65);
    for(let i=0;i<count;i++) {
      const a=phase+i*tau/count;
      at(x+cos(a)*r,y+sin(a)*r,r*.018,a+Math.PI/2,()=>jewel(0,0,1,sun));
    }
  }
  function blade() {
    p('M0 -38L4 -27L3 -4L5 -2L0 0L-5 -2L-3 -4L-4 -27Z',mist,ink,1.3);
    p('M0 -36L3 -27L2 -4L0 -2Z',jade,null);
    p('M0 -36L-3 -27L-2 -5L0 -25Z',white,null);
    p('M-1 13V0H1V13Z',deep,ink,1.3);
    line(gold,1.1,-1,5,1,5);line(gold,1.1,-1,9,1,9);
    p('M-9 -5L-6 -4L0 -2L6 -4L9 -5L7 1L0 3L-7 1Z',gold,ink,1.25);
    jewel(0,0,.64);jewel(0,13,.42);
  }
  function cache(id,w,h,b,draw) {
    Art.brush.sprite('spirit:'+key+':'+id,w,h,b,draw,2.5);
  }
  function wisp() {
    p('M-10 -1Q-12 -8 -5 -13Q1 -15 .5 -21Q12 -12 10 -1Q8 8 0 8Q-9 7 -10 -1Z',fade(-6,-14,4,8,white,sun,gold),bronze,1.5);
    oval(1,-1,7.4,5.8,pine);
    oval(-1.6,-1.5,1.2,2.3,white);oval(5,-1.7,1.2,2.3,white);
    star(-4,-10,2.6,white);
  }
  function worker(t,o) {
    light(0,-22,24,sun,.58);
    at(o.work*3,-15+o.bob*1.2+o.work*4,1,.09*o.bob+.22*o.work,()=>{
      at(0,0,.81,0,()=>lotus(0,0,1));
      at(0,-12,.85,0,wisp);
      p('M-18 -8Q-8 -9 0 -1Q8 -9 18 -8Q10 7 0 5Q-10 7 -18 -8Z',dye,ink,1.5);
      p('M-10 -4Q-3 1 0 0Q4 1 10 -4L5 2H-5Z',deep,null);
      jewel(0,2,.76,sun);
      both(()=>at(5,4,.33,2.35,()=>petal(true)));
    });
    star(-12,-28+sin(t*4)*3,1.9);
  }
  function head(apsara) {
    const hair=apsara?'#423354':ink;
    oval(-2,-4.2,10.2,9.4,hair,ink,1.6);
    oval(1,0,8.8,8.15,'#f0a981',ink,1.2);
    p('M-4 -6Q4 -10 9 -3L9 2Q6 8 0 7Q-4 6 -4 -6Z','#ffeace',null);
    p('M-2 -.8L2 -.1L-1 1Z M5 0L9 -1L6 1Z',ink,null);
    oval(.6,1,1.15,1.7,ink);oval(6.4,.8,1.1,1.6,ink);
    oval(1.05,.36,.52,.56,white);oval(6.9,.27,.46,.5,white);
    line('#b24f5a',.84,3,4,4.6,3.9);
    p('M-8 5Q-15 -8 -5 -13Q6 -17 10 -4Q5 -5 3 -9Q1 -4 -5 -2Q-3 0 -6 8Z',hair,ink,1.4);
    p('M-10 -5Q-6 -13 2 -11Q-5 -8 -6 -6Z',apsara?'#88608f':'#446b83',null);
    oval(-6,-13,5.4,4.8,hair,ink,1.45);
    p('M-13 -16Q-6 -12 2 -16L-3 -11L-9 -10Z',gold,ink,.85);
    if(apsara) {
      p('M-9 -11L-5 -16L-1 -13L4 -19L5 -13L9 -15L8 -9Q0 -7 -9 -11Z',gold,ink,1);
      jewel(2,-11,.51);
    } else line(sun,1.5,-11,-13,0,-12);
    jewel(-8,-6,.55);
    line(gold,1.05,-6,1,-6,6);
    oval(-6,7,1.35,1.7,sun,bronze,.6);
  }
  function robe(apsara) {
    p('M-7 -15L1 -17L7 -12L5 -4Q5 3 13 8L5 11L2 10L-5 17L-16 16L-22 13Q-12 10 -8 -1Z',fade(-14,-3,6,10,white,paper,shade),ink,1.6);
    p('M-6 -4L4 -4L-4 8L-16 15L-9 7Z',deep,null);
    p('M-4 -6Q1 4 -9 11Q2 8 6 1L5 -4Z',dye,ink,.9);
    p('M-17 13Q-7 13 -4 7L-8 14Z',mist,null);
    p('M-8 -14L-3 -16L5 -7L2 -5Z',dye,ink,.9);
    p('M-6 -5L5 -7L6 -3L-6 -1Z',gold,ink,.85);
    jewel(1,-4,.56);
    if(apsara) p('M-4 -14L3 -14L5 -11L1 -7Z','#ffd7b4',null);
  }
  function maiden(apsara,t,o) {
    const type=apsara?'moon':'sword';
    if(!apsara) {
      light(3,-3,23,aqua,.65);
      at(-11,-1,.84,1.45+.035*o.bob-.28*o.swing,blade,1.2);
      at(-17,-19,.62,-.39+.19*o.step,blade,.72);
    }
    else {
      at(-13,-35,.69,.46*t,()=>ring(0,0,15,0,5));
      at(-1,-40,.9,0,()=>ring(0,0,16,0,6));
    }
    at(o.swing*3,apsara?-21+.75*o.bob:-18+.5*o.bob,1,apsara?-.13+.06*o.bob:.06+.19*o.swing,()=>{
      at(-5,-19,1,-.26+o.step*.1,()=>{
        p('M-2 -8Q-12 -11 -15 -2Q-19 5 -25 2Q-20 11 -11 5Q-15 11 -21 12Q-5 14 -1 3Z',
          apsara?'#44314f':ink,ink,1.25);
        p('M-4 -7Q-11 -8 -14 -1Q-17 3 -21 4Q-16 5 -11 0Z','#52738c',null);
      });
      at(0,-13,.76,-.60+.13*o.bob,stream);
      at(2,-10,1,(apsara?-.33:.04)-o.swing*.66,()=>{
        p('M0 -3Q7 -2 11 -6L13 3L8 6L2 4Z',paper,ink,1.25);
        p('M9 -5L13 -6L14 2L10 4Z',dye,ink,.9);
        oval(15,-3,2.9,2.15,'#ffe5be',ink,1);
      });
      cache(type+'-dress',27,20,25,()=>{
        p('M-9 6L-1 5L5 13L9 15L9 17L-2 17Z',pine,ink,1.2);
        if(apsara)p('M-10 6L-4 10L-4 20L0 22L-6 22Z','#ffca92',ink,1.1);
        robe(apsara);
        p('M-8 -13Q-14 -9 -17 -6L-20 2L-10 0L-6 -5L-4 -10Z',paper,ink,1.4);
        p('M-15 -7L-18 -6L-20 2L-15 0Z',dye,ink,.95);
        jewel(-8,-10,.62);
      });
      at(0,-20,1,-.11*o.swing,()=>cache(type+'-face',16,22,13,()=>head(apsara)));
      at(-5,-10,.72,(apsara?-1.83:-.74)+.08*sin(t*3),stream);
      if(apsara)at(-10,0,.52,.41,()=>lotus(0,0,1));
    });
    if(apsara) {
      const x=18+o.swing*4,y=-30-o.swing*8;
      light(x,y,13,mist,.7);
      at(x,y,1.13,t*2.9,()=>{
        ring(0,0,10,0,4);
        p('M0 -10A10 10 0 0 0 0 10Q-6 2 0 -10Z',mist,pine,.85);
        star(0,0,4);
      });
    } else star(27,-6-o.swing*9,2.7,white);
  }
  function peak(x,y,s) {
    at(x,y,s,0,()=>{
      p('M-18 1L-14 -15L-10 -17L-7 -29L-3 -28L3 -46L8 -33L10 -17L13 -23L19 1Z',ink,ink,1.8);
      p('M-18 1L-10 -16L-7 -28L-5 -12L2 -43L3 -35L-1 -5L-6 0Z',shade,null);
      p('M3 -43L8 -32L9 -15L4 -19L5 -12L-1 -5L2 -27Z',pine,null);
      p('M-2 -28L3 -46L8 -33L5 -35L3 -31L2 -34Z M-10 -18L-7 -29L-5 -22L-7 -24Z',paper,null);
      p('M5 -2L13 -23L14 -13L12 -17L9 -4Z',aqua,null);
    });
  }
  function turtle(t,o) {
    for(const side of [-1,1]) {
      at(15*side,-15,side,.3*o.step,()=>{
        p('M-6 0Q2 -5 7 4L9 10L13 14L1 15L-5 8Z',pine,ink,1.5);
        p('M1 6L7 4L9 9L1 11Z',jade,ink,1);
        line(gold,1.7,3,14,3,12);line(gold,1.7,8,14,7,12);
      },1);
    }
    at(-5,-15,1,.08*o.step,()=>cache('turtle',36,52,15,()=>{
      p('M-25 0L-33 -5L-29 3L-17 6Z',jade,ink,1.5);
      oval(0,0,26,10,bronze,ink,1.5);
      oval(0,-3,28,10,gold,ink,1.45);
      p('M-27 -3Q-24 -24 -2 -24Q21 -24 27 -3Q9 13 -27 -3Z',fade(-10,-21,8,2,aqua,jade,pine),ink,1.6);
      p('M-24 -12L-15 -5L-8 -8L6 -5L13 -9L22 -7M-15 -5L-15 1M-8 -8V-20M6 -5L10 4M13 -9L11 -18',null,gold,1.6);
      peak(-3,-13,.78);
      peak(7,-12,.51);
      cloud(-9,-18,.54);
      p('M-10 -11L2 -9L7 -2L0 10L-13 6L-17 -4Z',dye,ink,1.65);
      p('M-13 -7L-2 -5L2 -1L-1 7L-11 4Z',deep,gold,1.22);
      jewel(-5,0,.8);
    }));
    at(22+o.swing*6,-18-o.swing*3,1,-.13+o.swing*.18,()=>{
      p('M-9 -8L-12 -15L-3 -10Q9 -15 12 -5L15 1L11 2Q9 11 -4 7L-9 9L-7 4L-12 -1Z',jade,ink,1.55);
      p('M-6 -8Q3 -14 9 -7L2 -8L-2 -3Z',aqua,null);
      p('M-6 3Q4 4 13 0Q11 8 3 8L-3 7Z',paper,ink,1);
      p('M-3 -7L6 -5L3 -1L0 -2Z',ink,null);line(sun,1.7,1,-4,3,-4);
      p('M-8 -8L-16 -20L-6 -15L-3 -10Z',gold,ink,1.1);
    });
  }
  function stag(t,o) {
    for (const back of [true,false]) {
      for(const side of [-1,1])at(11*side,-20,side,.48*o.step*side*(back?1:-1),()=>{
        p('M-5 0L4 -3L6 6L2 15L6 20H0L-1 14L0 8Z',back?shade:paper,ink,1.3);
        line(gold,2,0,15,2,15);
      },1);
      if(back) {
        at(-13,-24,.53,.29+.19*o.bob,stream);
        p('M-14 -3Q-10 -4 -10 1M-13 -30Q-19 -23 -16 -17Q-13 -13 -9 -20L-5 -30Z',paper,ink,1.15);
        oval(-2,-22,17.8,9.5,paper,ink,1.65);
      }
    }
    at(9,-24,1,.46*o.swing,()=>{
      p('M-6 1L-2 -10Q-1 -16 1 -19L-7 -25L3 -22Q13 -26 14 -20L19 -15Q17 -9 9 -11L6 -2Q2 8 -6 8',paper,ink,1.4);
      p('M-2 -14L-6 -12L-3 -11L-9 -7L-5 -6L-10 -1L-2 1L1 -13Z',shade,null);
      line(ink,2,9,-18,11,-17);
      line(ink,1.65,16,-14,18,-14);
      light(0,-27,19,aqua,.74);
      for(const side of [-1,1])at(4,-21,side,0,()=>{
        p('M0 0L6 -9L6 -16L10 -10L17 -14L13 -8L18 -7L7 -5L2 1Z',gold,ink,1.3);
        line(sun,1.08,2,-1,8,-8,15,-12);
      },1);
      p('M-9 -22L-6 -27L-1 -20Z',dye,ink,1);
      jewel(6,-22,.52);
      line(mist,1.05,19,-30,13,-32,5,-30,-2,-33,-9,-28,-16,-31);
      star(-10,-32,2+sin(t*4),white);
      star(16,-31,2.7-sin(t*4),white);
    });
    p('M-10 -30Q-2 -27 6 -30L4 -16L-4 -11L-13 -15Z',dye,ink,1.4);
    p('M-7 -26L3 -26L1 -18L-4 -14L-9 -18Z',deep,gold,.9);
    jewel(-4,-21,.66);
    line(gold,2,5,-32,15,-27);jewel(13,-26,.67);
  }
  function whale(t,o) {
    const wave=sin(t*2.7);
    at(o.swing*5,-52+2*wave,1,.075*wave+.14*o.swing,()=>{
      at(-26,1,1,.19*wave,()=>{
        p('M0 -5Q-13 -4 -15 -18Q-27 -15 -28 -31Q-17 -29 -14 -24Q-11 -35 0 -37Q-1 -22 -10 -19Q-6 -10 4 -10Z',
          fade(0,-34,-16,-5,mist,jade,pine),ink,1.65);
        line(sun,1.2,-25,-27,-14,-20,-8,-26,-4,-31);
      });
      at(-10,13,1,.17*wave,stream);
      cache('whale',52,40,30,()=>{
        p('M-39 -16Q-15 0 1 -14Q17 -27 36 -19Q48 -15 47 1Q47 19 21 21Q-19 20 -39 -16Z',
          fade(2,-23,17,13,aqua,'#377bb1','#252f6d'),ink,1.9);
        p('M-28 -3Q6 15 46 2Q43 18 23 20Q-7 21 -28 -3Z',fade(12,6,5,25,white,shade),ink,1.3);
        p('M4 11Q21 16 39 10M1 13Q21 20 30 16',null,'#739caf',.95);
        p('M-1 -14Q23 -31 41 -13Q22 -21 13 -15Z',mist,null);
        p('M0 -12L7 -3L17 -8L24 -4L31 -12',null,mist,1);
        for(const [x,y] of [[0,-12],[7,-3],[17,-8],[24,-4],[31,-12]])star(x,y,2.8);
        oval(30,.8,3.6,3.4,ink,gold,1);
        oval(31,-.2,1.5,1.4,white);
        p('M-11 -8Q-9 4 -15 11L-24 6L-25 -6Z',dye,ink,1.4);
        jewel(-18,2,.91);
      });
      at(11,6,1,-.28*wave,()=>{
        p('M0 0Q-4 22 -32 20Q-27 16 -26 13L-34 10Q-21 5 -14 -1Z',fade(-25,18,1,3,paper,aqua,jade),ink,1.65);
        p('M-29 11Q-17 9 -6 4M-28 18Q-14 16 -4 5',null,pine,1.04);
      });
      at(18,-20,1,-.04,()=>lotus(0,0,.59));
      for(let i=0;i<5;i++)star(-39+i*8,-9+sin(t*3+i)*3,1.5+sin(t+i));
    });
  }
  function lookingGlass(t,o) {
    at(0,-34+1.5*o.bob,1,0,()=>{
      light(0,0,34,mist,.8);
      for(let i=0;i<8;i++)at(0,0,1.37,t*.65+i*tau/8,()=>petal(i%2===0));
      oval(0,0,21,21,fade(-20,-12,16,17,pine,violet,jade));
      ring(0,0,21,-t*.47);
      light(0,0,16,mist,.72);
      at(3*o.swing,-1,.92,0,wisp);
      lotus(0,15,.64);
      both(()=>at(13,10,.6,-1.6+.1*cos(t*3),stream));
    });
  }
  function formation(t,o) {
    at(0,-30+1.2*o.bob,1,0,()=>{
      light(0,0,33,aqua,.6);
      ring(0,0,23,t*.53);
      at(0,0,1,-t*.61,()=>{
        p('M0 -20L17 10L-17 10Z M0 20L17 -10L-17 -10Z','#58ebda50',sun,1.2);
      });
      for(let i=-2;i<=2;i++){
        const phase=t*3+i*1.7;
        at(i*10,4+Math.abs(i)*3+sin(phase)*2,i===0?1.02:.76,i*.33+o.swing*1.16,blade);
      }
      at(0,18,.67,0,()=>lotus(0,0,1));
      jewel(0,10,1.07);
    });
  }
  // A sword's spirit wears a fox mask. The sword and its wake move as one.
  function edgeSoul(t,o) {
    const strike=o.swing, drive=o.step*.14;
    at(-6+strike*8,-15+o.bob*2,1,-.21*strike+drive,()=>{
      light(0,0,25,mist,.7);
      p('M-32 -4L-7 -3L4 0L-31 8L-18 3L-33 4L-20 0Z',aqua,null);
      at(-12,0,.86,1.46+.1*strike,blade,1.14);
      at(-3,-17,.68,.33+.14*o.bob,stream);
      at(0,-13,.8,-.35+.17*sin(t*5),stream);
      cache('edge-soul',32,53,5,()=>{
        p('M-4 -28Q-9 -23 -23 -23L-18 -18L-29 -14Q-20 -8 -7 -11L-11 -4Q7 -4 12 -11L20 -9L15 -16L20 -22L11 -29Z',
          fade(-19,-21,3,-4,pine,deep,dye),ink,1.6);
        p('M-21 -14Q-5 -13 4 -22L6 -18Q-3 -10 -21 -14Z',mist,null);
        line(gold,2,-3,-21,9,-16,16,-19); jewel(9,-16,.67);
        p('M-7 -29L-16 -45L0 -39L12 -40L23 -48L20 -34L25 -30L13 -21L2 -21L-10 -25L-3 -27Z',paper,ink,1.7);
        p('M-13 -42L0 -36L-5 -34ZM21 -44L18 -36L14 -38Z',deep,null);
        p('M-4 -30L11 -29L14 -22L5 -23Z M16 -30L23 -34L21 -29L17 -27Z',pine,null);
        line(gold,1.8,4,-28,8,-27);line(gold,1.55,18,-29,20,-30);
        p('M-5 -34L2 -36L8 -33L1 -34Z M13 -25L17 -26L15 -23Z',bronze,null);
        jewel(10,-35,.68);
        line(gold,1.4,-5,-28,-8,-20);jewel(-8,-20,.49);
      });
      at(4,-16,.45,1.04+strike*.5,blade,.71);
      star(29,-5,2.2+strike*2,white);
    });
  }
  // Gilded guardian. The outer pair of hands rise independently in blessing.
  function guardian(t,o) {
    const fl=sin(t*2.3),s=o.swing;
    at(2*s,-6+1.4*fl,1,0,()=>{
      light(0,-49,46,sun,.47);
      ring(0,-54,28,t*.35,12);
      both(()=>at(19,-34,1,-.23+.12*fl+.39*s,()=>{
        p('M-9 2Q9 12 18 -8L20 -19L8 -22Q4 -10 -3 -12Z',fade(1,-16,8,2,sun,gold,bronze),ink,1.7);
        p('M7 -18L7 -26L11 -25L10 -33L13 -32L14 -36L18 -32L20 -33L22 -22L19 -14L13 -13Z',sun,ink,1.4);
        line(bronze,1.1,12,-30,13,-26);line(bronze,1,16,-32,17,-26);
        p('M6 -19L21 -17L20 -10L6 -13Z',dye,ink,1.5);jewel(14,-15,.68);
        star(15,-24,3.7,bronze);
      }));
      cache('guardian',42,88,12,()=>{
        p('M-20 -6L-26 -34L-14 -47H14L26 -34L20 -6Z',fade(-18,-33,20,-17,bronze,sun,gold),ink,2);
        both(()=>{
          p('M0 -31L19 -44L26 -42L33 -48L34 -36L27 -27L22 -26L28 -14L10 -8L0 -12Z',deep,ink,1.5);
          p('M8 -30L25 -36L32 -43L28 -32L12 -26Z',dye,gold,1);
          p('M0 -17L23 -26L33 -12L19 -5L0 -2Z',gold,ink,1.65);
          p('M4 -13L20 -21L26 -16L12 -11Z',sun,null);
        });
        oval(0,-60,14,15,bronze,ink,1.8);
        both(()=>{
          oval(15,-54,4,7,gold,ink,1.4);
          oval(16,-47,3,4,null,bronze,2);
        });
        p('M-13 -63H13V-52L8 -43L0 -40L-8 -43L-13 -52Z',fade(-12,-52,12,-52,gold,sun,gold,bronze),ink,1.65);
        both(()=>{
          p('M1 -54L6 -58L13 -56L8 -56L4 -53Z M2 -51Q7 -49 11 -53Q8 -47 2 -51Z',pine,null);
          p('M0 -62L6 -74L10 -68L19 -76L16 -59L8 -61L0 -56Z',gold,ink,1.3);
          jewel(12,-65,.63);
        });
        p('M-7 -64L0 -83L7 -64L0 -57Z',sun,ink,1.55);jewel(0,-67,.91);
        line(bronze,1.4,-3,-46,1,-45,4,-46);
        for(let i=-3;i<=3;i++)oval(5.1*i,-32-i*i*.98,2.4,2.5,i===0?sun:paper,bronze,1);
        lotus(0,2,1.53);
      });
      both(()=>at(17,-25,1,.02*fl+s*.67,()=>{
        p('M6 -9L10 -1L4 5L-11 4L-17 -2L-17 -17L-13 -15L-9 -6L-8 -13L-5 -12L-4 -6Z',gold,ink,1.5);
        p('M-16 -14L-10 -3L-15 -4Z',paper,null);
        p('M-9 -6L-4 -8L1 4L-5 6Z',dye,ink,1.3);
      }));
      jewel(0,-13,1.05);
    });
  }
  function silkwings(t,o) {
    const beat=sin(t*7.4), pulse=sin(t*3.1),s=o.swing;
    at(1.6*s,-62,.94,.08*pulse+s*.19,()=>{
      light(0,1,38,'#e5c3ff',.56);
      both(()=>{
        at(0,4,.87+.11*beat,-.13*beat,()=>cache('moth-wing',41,39,35,()=>{
          p('M0 -5C6 -29 29 -26 38 -35Q42 -10 24 -6Q40 -3 28 14Q21 17 24 29Q14 25 12 16Q3 16 0 7Z',
            fade(8,-25,24,24,peach,violet,'#353368'),ink,1.8);
          p('M2 -2Q9 -20 32 -28Q34 -15 24 -12L14 -10L22 -8Z',fade(7,-7,29,-25,dye,mist,white),sun,1.1);
          p('M5 2Q32 -5 26 6L21 12L19 20L14 11Q9 13 5 2Z',fade(15,-4,12,12,dye,peach),sun,.96);
          p('M9 -6L29 -23L20 -12Z',deep,null);
          oval(18,4,5.4,5.1,violet,gold,1.2);star(18,4,3.8,white);
          for(let i=0;i<4;i++)oval(32-i*2,-13+i*2,1.15,.95,white);
        }),1);
        at(4,9,.64,-1.8+.13*pulse,stream);
        p('M1 -7Q8 -30 16 -21',null,gold,1.5);
        star(16,-21,2.5);
      });
      oval(0,0,5,13,deep,ink,1.4);jewel(0,3,1.1);
      at(0,-5,.57,0,wisp);
      for(let i=0;i<3;i++)star(20*cos(i*2.1+t),30+sin(i*2.1+t*2)*5,2,mist);
    });
  }
  function thunderbird(t,o) {
    const flap=sin(t*4.4),s=o.swing;
    at(1+s*3,-58+o.bob*2,.92,.09*o.bob+.1*s,()=>{
      light(0,-9,50,'#95dafa',.46);
      for(let i=-1;i<=1;i++)at(-14,8,1,.16*flap-.42*i,()=>{
        p('M8 -7Q-8 3 -29 3L-21 9L-29 17Q-4 20 8 3Z',fade(-19,4,4,4,aqua,'#5788da','#29355b'),ink,1.55);
        jewel(-20,10,.74);
      });
      function wing(){
        cache('peng-wing',49,55,13,()=>{
          p('M-6 9Q-12 -7 -2 -23Q7 -40 41 -50L31 -39L45 -43L30 -28L44 -31L29 -19L39 -18L23 -10L30 -6L14 -3L4 9Z',
            fade(1,-48,21,0,white,dye,'#296999','#243360'),ink,1.9);
          p('M-5 -4Q-6 -35 37 -47L18 -35L27 -35L8 -25L18 -26L1 -14Z',mist,null);
          p('M-1 1L7 -13L5 -18L20 -33L16 -21L25 -24L8 -8L9 -4Z',gold,ink,1.1);
          p('M21 -23L34 -35M23 -17L33 -24M18 -11L30 -15',null,mist,1.4);
          for(let i=0;i<3;i++)star(5+i*9,-7-i*6,2.3);
        });
      }
      at(5,-3,.9,.13*flap-.02,wing,.94-.24*flap);
      at(-5,-4,-.94,-.1*flap,wing,.96-.21*flap);
      cache('peng-body',45,40,28,()=>{
        p('M-33 1L-14 -9Q-4 -24 14 -19L26 -27L24 -19Q40 -17 37 -6L42 -2L29 2Q18 27 -14 16L-25 10L-19 10Z',
          fade(-14,-18,12,18,'#6771a8','#242e5e',ink),ink,1.9);
        p('M-14 14Q3 9 11 -4Q20 3 29 2Q15 26 -14 14Z',fade(10,2,16,18,paper,mist,shade),ink,1.25);
        p('M6 -14L-1 -26L12 -23L16 -32L22 -19L34 -17L20 -12L8 -9Z',gold,ink,1.25);
        p('M19 -10L35 -14L25 -7Z',aqua,null);star(25,-10,2.8,white);
        p('M34 -9Q46 -9 41 4L35 1L28 -2Z',gold,ink,1.3);
        p('M-19 -6L-8 -11L5 -8L11 -2L-1 11L-17 7Z',dye,ink,1.6);
        jewel(-5,0,1.17);line(sun,1.5,8,-8,15,-3,26,-1);
      });
      for(let i=0;i<2;i++){
        const x=-35+i*20;
        line(mist,1.6,x,5,x-3,15,x+3,14,x+1,24+3*flap);
        star(x+1,24+3*flap,2.4);
      }
    });
  }
  function setup(e,team) {
    dye=team.col;deep=team.mid;key=e.team;
  }
  function unit(e,t,team,o) {
    setup(e,team);
    switch(e.type) {
      case 'worker': worker(t,o);break;
      case 'melee': maiden(false,t,o);break;
      case 'ranged': maiden(true,t,o);break;
      case 'heavy': turtle(t,o);break;
      case 'flyer': whale(t,o);break;
      case 'mage': stag(t,o);break;
      case 'vanguard': lookingGlass(t,o);break;
      case 'sage': formation(t,o);break;
      case 'warden': edgeSoul(t,o);break;
      case 'titan': guardian(t,o);break;
      case 'seeker': silkwings(t,o);break;
      case 'avatar': thunderbird(t,o);break;
    }
  }
  // Relief-carved circular plinths and jade finials tie the landmarks together.
  function dais(x,y,s) {
    at(x,y,s,0,()=>{
      oval(0,0,51,18,pine,ink,1.8);
      oval(0,-3,51,18,shade,ink,1.35);
      oval(0,-6,48,17,deep,ink,1.65);
      oval(0,-10,48,17,paper,ink,1.7);
      oval(0,-10,41,14,fade(-38,-13,25,-5,mist,jade,pine),bronze,1.3);
      oval(0,-10,37,12,null,sun,.88);
      for(let i=-3;i<=3;i++){
        const a=i*.437;
        const px=48*sin(a),py=-6+17*cos(a);
        at(px,py,.72,-a*.38,()=>{
          p('M-7 -4L7 -4L6 3L0 7L-6 3Z',dye,ink,1.25);
          jewel(0,0,.63,sun);
        });
      }
    });
  }
  function boulder(x,y,s) {
    at(x,y,s,0,()=>{
      p('M-42 -5L-31 -13L-15 -9L-4 -16L14 -14L24 -9L36 -13L42 -3L37 6L24 8L21 16L11 13L4 26L-3 21L-11 26L-22 13L-30 12L-35 2Z',
        fade(-21,-14,12,21,shade,pine,ink),ink,1.65);
      p('M-42 -5L-26 -11L-12 -7L-2 -12L14 -11L25 -6L36 -12L40 -5L26 -2L20 3L4 1L-8 4L-26 0Z',jade,pine,1.18);
      p('M-40 -5L-31 -12L-15 -9L-10 -6L-22 -7L-29 -4ZM-27 2L-13 5L-16 10L-22 12ZM-6 5L4 1L0 18ZM21 4L27 -2L22 12Z',
        '#8de4cb',null);
      p('M6 2L11 5L7 14ZM16 -10L26 -7L22 -5L14 -6ZM-15 9L-10 6L-12 18Z',aqua,null);
    });
  }
  function needles(x,y,s,blossom=false) {
    const a=blossom?'#742e53':pine,b=blossom?'#d44b76':jade,d=blossom?'#ffb8ba':'#8cd698';
    at(x,y,s,0,()=>{
      p('M-20 1Q-21 -4 -13 -5Q-13 -11 -4 -9Q8 -16 11 -8Q21 -10 18 -4Q25 1 17 3L18 5L7 4Q4 8 -4 5Q-9 8 -16 4Q-24 4 -20 1Z',a,ink,1.35);
      p('M-18 0Q-18 -4 -11 -5Q-11 -11 -3 -8Q6 -15 10 -7Q18 -9 16 -4L20 -2Q12 2 9 -1Q1 3 -6 0Q-10 4 -18 0Z',b,null);
      p('M-13 -4Q-11 -10 -4 -8Q6 -15 10 -7L7 -6L4 -7L0 -5L-2 -6L-5 -4L-9 -5Z',d,null);
      if(blossom)for(let n=0;n<9;n++)oval(-15+n*3.7,-3+3*sin(n*5),1.42,.94,paper);
    });
  }
  function pineTree(x,y,s) {
    at(x,y,s,0,()=>{
      p('M-6 0Q1 -4 -3 -10L-15 -13L-16 -16L-4 -14L3 -23L-5 -32L5 -26L8 -31L7 -21L3 -17L15 -18L11 -14L1 -13L3 -3L9 0Z',ink,ink,1.35);
      needles(-13,-16,.52);needles(11,-19,.65);needles(0,-29,.74);
    });
  }
  function shrine(x,y,s) {
    at(x,y,s,0,()=>{
      p('M-25 0V-26H25V0L0 7Z',fade(-21,-19,12,-4,paper,shade),ink,1.75);
      p('M-12 3V-17L0 -22L12 -17V3L0 6Z',deep,ink,1.55);
      for(const n of [-22,-12,0,12,22]) {
        line(ink,4,n,-22,n,5-Math.abs(n)*.25);
        line(gold,1.7,n-.2,-20,n-.2,5-Math.abs(n)*.25);
      }
      both(()=>{
        p('M3 -15L9 -14L9 0L3 2Z',pine,ink,1);
        p('M4 -13L8 -12L8 -7L4 -6Z',sun,bronze,.8);
        line(gold,.84,6,-12,6,-6);
        oval(17,-9,2.62,4.3,dye,bronze,1);
      });
      p('M-26 -23V-40H26V-23L0 -16Z',jade,ink,1.5);
      for(const n of [-18,-9,0,9,18])line(sun,2.6,n,-38,n,-26);
      for(let i=0;i<2;i++)at(0,i?-42:-24,i?.95:1,0,()=>{
        p('M-39 -11Q-23 -4 -10 -15L0 -24L10 -15Q23 -4 39 -11Q33 -2 23 0L0 8L-23 0Q-33 -2 -39 -11Z',
          fade(0,-15,0,6,dye,deep,pine),ink,1.9);
        both(()=>{
          p('M0 -21Q12 -6 28 -7L0 1Z',dye,null);
          p('M0 -15Q8 -4 21 -3M0 -10Q6 -3 14 -1',null,deep,1.1);
          p('M0 -19Q11 -6 23 -5M0 -13Q5 -7 12 -4',null,mist,.82);
          p('M0 4Q31 0 39 -12Q38 -2 26 1L0 9Z',gold,ink,1.22);
          line(sun,1.2,2,5,23,0,33,-4);
          jewel(34,-1,.47,sun);
        });
        jewel(0,4,.82);
      });
      for(const x of [-22,22]){
        line(bronze,1.7,x,-23,x,-13);
        oval(x,-14,3.65,5.12,gold,ink,1.25);
        oval(x-.65,-14,1.91,3.71,sun);
        line(gold,.98,x,-8,x,-6);
      }
      p('M-6 -61L0 -80L6 -61Z',gold,ink,1.5);
      jewel(0,-65,.74);
      p('M-33 0L0 7L33 0L30 5L0 14L-30 5Z',paper,ink,1.45);
    });
  }
  function palace(t,rig) {
    const y=sin(t*1.5)*2;
    at(0,y,1,0,()=>{

      rig.part(0.52, 'lock', ()=>{
        light(-7,-90,63,mist,.78);
        oval(-6,-92,45,45,'#faebae87');
        ring(-6,-92,46,0,12);
      }, {cx:-6,cy:-92,a:-rig.t*.17});
      rig.part(0.16, 'hoist', ()=>{
        peak(-38,-36,2);peak(37,-31,1.69);peak(60,-33,1.18);
        pineTree(-63,-55,.87);pineTree(58,-76,.72);
        cloud(-54,-69,1.23);cloud(54,-52,1.28,-1);
      });
      rig.part(0, 'bed', ()=>{
        boulder(0,-18,1.81);
      });
      rig.part(0.34, 'fold', ()=>{
        both(()=>{
          p('M23 -27L36 -29L33 16L25 29L27 11Z',fade(28,-28,32,26,mist,aqua,'#70e9fb00'),null);
          line(white,1.5,28,-25,29,-1,28,14);
          boulder(72,-26,.61);pineTree(73,-31,.9);
          shrine(49,-36,.58);
        });
      });
      rig.part(0.41, 'drop', ()=>{
        dais(0,-37,1.1);
      });
      rig.part(0.65, 'drop', ()=>{
        shrine(0,-56,1.13);
      }, {y:-3*rig.wave-6*rig.kick});
      rig.part(0.78, 'fan', ()=>{
        p('M-13 -47L13 -47L25 -19L0 -9L-25 -19Z',shade,ink,1.3);
        p('M-8 -47L8 -47L16 -17L0 -11L-16 -17Z',dye,ink,1.6);
        for(let i=0;i<6;i++)line(sun,1,-9-i*1.5,-42+5*i,0,-39+5*i,9+i*1.5,-42+5*i);
        jewel(0,-9,1.55);
        both(()=>{ pineTree(42,-24,.7); lotus(59,-13,.58); });
      }, {cy:-47});

      rig.live(0.81, 'fold', ()=>{
        cloud(-44+3*sin(t),-5,1.19);
        cloud(48-4*sin(t),7,1.02,-1);
        // The three keystones lift out of the steps in succession.
        for(let i=-1;i<=1;i++){
          const v=rig.engage(.29+.13*i),a=t*.82+i*.88;
          const x=i*(19+11*v)+6*sin(a),y=-6-v*(17+7*cos(a*2));
          at(x,y,.76,.28*sin(a),()=>jewel(0,0,1.3,i?dye:sun));
        }
        star(0,-143,4+sin(t*3));
        star(-36,-123,2.8);
      }, {cy:0});
    });
  }
  function pond(t,rig) {

    rig.part(0, 'bed', ()=>{
      dais(0,0,1);
    });
    rig.part(0.22, 'fold', ()=>{
      oval(0,-11,41,13,fade(-20,-17,16,-2,pine,jade,aqua),sun,1);
    });
    rig.part(0.4, 'grow', ()=>{
      both(()=>{
        oval(27,-9,11,4,pine,ink,1);
        oval(26,-11,10,3.4,jade,aqua,1);
        lotus(31,-14,.48);
      });
      oval(0,-8,22,5,null,mist,1.5);
    });

    rig.live(0.58, 'grow', ()=>{
      light(0,-37,36,sun,.76);
      at(0,-14+1.2*sin(t*2),1,0,()=>{
        lotus(0,0,1.58,.74+.24*sin(t*2));
        at(0,-38+sin(t*2)*7,1,0,()=>{
          p('M0 0Q-17 -6 0 -25Q17 -6 0 0Z',fade(-6,-20,6,-2,sun,gold,bronze),ink,1.23);
          jewel(0,-10,1.12);star(-3,-13,2,white);
        });
      });
      star(-16,-48+sin(t*2)*3,2.3);
      star(24,-32+cos(t*2)*5,2.1);
    }, {cy:-14});
  }
  function forge(t,rig) {

    rig.part(0, 'bed', ()=>{
      dais(0,0,1.37);
    });
    rig.part(0.19, 'hoist', ()=>{
      boulder(0,-22,1.35);
    });
    rig.wings(0.39,()=>{
      at(34,-51,1.18,2.65,blade);
      boulder(32,-15,.74);
      pineTree(53,-15,.65);
      at(59,-13,.48,.1,()=>lotus(0,0,1));
    });
    rig.part(0.64, 'drop', ()=>{
      at(0,-73,1.91,Math.PI,blade,1.8);
    }, {y:-7*rig.wave-10*rig.kick});
    rig.part(0.79, 'raise', ()=>{
      p('M0 -6L-4 -38L0 -60L4 -38Z',dye,ink,1);
      jewel(0,-30,1.09,sun);
      boulder(-8,-11,.59);boulder(17,-13,.36);
      cloud(-28,-7,.83);cloud(38,-5,.77,-1);
    });

    rig.live(0.84, 'drop', ()=>{
      light(0,-21,22,aqua,.68);
      oval(0,-19+sin(t*3)*3,21,6,null,mist,1.4);
      star(-10,-72,3.9+cos(t*4));
    }, {cy:0});
  }
  function cherry(t,rig) {

    rig.part(0, 'bed', ()=>{
      dais(0,0,1.23);boulder(-4,-21,1);
    });
    rig.part(0.45, 'lock', ()=>{
      ring(0,-69,42,0,12);
    }, {cy:-69,a:rig.t*.28});
    rig.part(0.19, 'grow', ()=>{
      p('M-34 -14Q-9 -30 -20 -45L-35 -58L-56 -58L-44 -63L-52 -81L-33 -66L-13 -62Q-2 -60 4 -78L-8 -86L-28 -85L-13 -91L-17 -103L5 -93L13 -102L24 -113L20 -88L11 -74L35 -80L42 -92L44 -81L61 -75L30 -68L15 -56L-4 -48Q-14 -34 5 -33L28 -50L40 -45L24 -38L13 -25L31 -17L12 -18L6 -11L-7 -18L-19 -9L-20 -18Z',
        fade(-20,-66,8,-52,'#885966','#493948',ink),ink,1.9);
      p('M-30 -16Q-5 -29 -14 -44Q-23 -62 0 -58L14 -79L3 -56L-10 -50Q-12 -28 4 -25L-7 -26L-14 -17L-13 -25Z',gold,null);
      p('M-14 -48L-2 -43L-8 -38L0 -30',null,mist,2);
    });
    rig.part(0.52, 'grow', ()=>{
      for(const [x,y,s] of [[-48,-69,1],[-32,-87,1.11],[44,-78,1.24],[16,-99,1.45],
        [-2,-111,1.11],[39,-51,1.1],[-13,-64,.79],[-45,-32,.92]])needles(x,y,s,true);
    }, {cy:-41,a:.074*rig.wave});
    rig.part(0.67, 'fan', ()=>{
      both(()=>{
        line(gold,1.4,34,-46,34,-24);
        jewel(34,-31,.95);
      });
    }, {cy:-45});
    rig.part(0.78, 'grow', ()=>{
      lotus(0,-7,.83);
    });

    rig.live(0.82, 'drop', ()=>{
      const flash=Math.pow(Math.max(0,sin(2.6*t)),8);
      light(-3,-66,42,mist,.12+flash*.51);
      if(flash>.1)line(white,1.6,-3,-101,8,-85,-3,-84,0,-71,-14,-59,-10,-48);
      for(let i=0;i<9;i++){
        const v=(t*.21+i/9)%1;
        at(55*sin(i*15)+7*cos(t*2+i),-94+80*v,1,t+i,()=>oval(0,0,2.4,1.3,peach));
      }
    }, {cy:0});
  }
  function portal(t,rig) {

    rig.part(0, 'bed', ()=>{
      dais(0,0,1.3);
    });
    rig.part(0.38, 'fold', ()=>{
      oval(0,-61,48,48,fade(-25,-107,24,-21,pine,'#293465','#724f98','#8dfde9'),ink,2);
      oval(0,-61,47,47,null,gold,4);
      oval(0,-61,43,43,null,paper,1);
      for(let i=1;i<60;i++)oval(38*sin(i*3.1)*cos(i),-61+38*sin(i*3.1)*sin(i),.55+i%3*.22,.85,white);
    });
    rig.part(0.18, 'grow', ()=>{
      both(()=>{
        p('M20 -10L45 -42L49 -88L60 -98L57 -67L63 -52L56 -40L56 -17L48 -6L23 0Z',
          fade(32,-56,57,-52,shade,paper,shade),ink,1.7);
        p('M42 -28L49 -60L53 -70L54 -27L45 -15L30 -9Z',dye,ink,1.33);
        jewel(51,-46,1.15);
        lotus(44,-9,.72);
      });
    });
    rig.part(0.64, 'grow', ()=>{
      lotus(0,-101,.87);
    }, {cy:-102,y:-5*rig.wave});
    rig.part(0.76, 'fold', ()=>{
      cloud(-23,-7,.86);cloud(26,-5,.95,-1);
    });

    rig.live(0.72, 'lock', ()=>{
      at(0,-61,1,-t*.24,()=>{
        ring(0,0,38,0,9);
        p('M-30 -9C-7 -41 32 -21 20 6C23 -16 -6 -33 -30 -9ZM30 9C7 41 -32 21 -20 -6C-23 16 6 33 30 9Z',aqua,null);
        at(0,0,.7,.9,()=>oval(0,0,39,11,null,sun,1.3));
      });
      light(0,-61,24,mist,.83);star(0,-61,8+sin(t*2)*2,white);
    }, {cy:-61});
  }
  function mirrorTower(t,rig) {

    rig.part(0, 'bed', ()=>{
      dais(0,0,.87);
    });
    rig.part(0.16, 'raise', ()=>{
      p('M-26 -10L-11 -26L-8 -70H8L11 -26L26 -10L0 -4Z',fade(-11,-44,14,-41,shade,paper,shade),ink,1.7);
      p('M0 -2L-9 -15L0 -43L9 -15Z',dye,ink,1.4);jewel(0,-16,.85);
    });
    rig.part(0.37, 'grow', ()=>{
      both(()=>{
        p('M4 -40Q29 -50 40 -96Q44 -80 37 -63L43 -68Q38 -48 23 -42L30 -41L11 -33Z',paper,ink,1.6);
        p('M9 -41Q33 -59 37 -76Q34 -55 9 -41Z',gold,null);
      });
    });
    rig.part(0.54, 'fold', ()=>{
      oval(0,-80,29,31,fade(-10,-110,15,-52,violet,pine,jade),ink,2.3);
    });
    rig.part(0.69, 'lock', ()=>{
      p('M5 -103Q-17 -81 3 -68Q12 -62 23 -73Q16 -54 -8 -59Q-27 -66 -21 -88Q-17 -101 5 -103Z',paper,null);
      star(8,-94,2.2);star(-14,-79,3.32,bronze);
      ring(0,-80,30,0,8);
    }, {cy:-80,a:.48*rig.wave+rig.strike*.4});
    rig.part(0.8, 'drop', ()=>{
      jewel(0,-111,1.58);
      lotus(0,-39,.79);
    });

    rig.live(0.83, 'drop', ()=>{
      light(8,-86,21,sun,.32);star(13,-85,4+sin(t*2.9),white);
    }, {cy:0});
  }
  function armillary(t,rig) {

    rig.part(0, 'bed', ()=>{
      dais(0,0,1.25);
    });
    rig.part(0.14, 'grow', ()=>{
      both(()=>{
        p('M-6 -21L41 -55L52 -53L32 -31L43 -16L26 -10L23 -21L4 -13Z',paper,ink,1.6);
        jewel(36,-22,1.18);
      });
    });
    rig.part(0.33, 'grow', ()=>{
      lotus(0,-9,.84);
    });
    rig.part(0.49, 'lock', ()=>{
      ring(0,-68,46,0,12);
    }, {cy:-68,a:rig.t*.24});
    rig.part(0.66, 'drop', ()=>{
      jewel(0,-115,1.24);
    }, {y:rig.wave*6});

    rig.live(0.76, 'grow', ()=>{
      at(0,-68,1,0,()=>{
        light(0,0,54,aqua,.72);
        oval(0,0,24,24,fade(-15,-21,11,18,white,dye,pine),ink,1.55);
        oval(0,0,20,20,null,mist,1.3);
        star(0,0,8+sin(t*3));
        for(let i=0;i<3;i++)at(0,0,.22+.78*rig.engage(.17*i),t*(i===2?-.47:.35)+i*1.08,()=>{
          oval(0,0,53,17,null,ink,3.7);oval(0,0,53,17,null,i===1?sun:gold,2.07);
          jewel(53*cos(i+t),17*sin(i+t),.97,i===1?peach:dye);
        });
      });
    }, {cy:-68});
  }
  // Two ceramic dragons pour streams of liquid gold into the floating crucible.
  function crucible(t,rig) {

    rig.part(0, 'bed', ()=>{
      dais(0,3,1.37);
    });
    rig.part(0.36, 'grow', ()=>{
      both(()=>{
        peak(42,-20,1.6);
        cloud(51,-25,.71);
        p('M29 -25L48 -35L46 -64L58 -72L65 -53L58 -32L62 -24L39 -8Z',
          fade(24,-42,55,-40,pine,dye,jade),ink,1.8);
        p('M29 -54L23 -64L34 -75L53 -66L65 -73L55 -55L62 -59L49 -45L36 -45Z',paper,ink,1.85);
        p('M22 -56L21 -64L34 -68L38 -54L27 -50Z',shade,ink,1.6);
        p('M31 -72L41 -82L39 -91L48 -82L59 -89L54 -78L38 -68Z',gold,ink,1.7);
        p('M37 -65L49 -68L41 -60Z',ink,null);
        oval(41,-65,2,1.5,gold);
        jewel(53,-58,1.01);
      });
    }, {cy:-36,y:rig.wave*3});
    rig.part(0.15, 'hoist', ()=>{
      oval(0,-15,54,17,bronze,ink,2);
      p('M-56 -37Q-47 21 0 10Q47 21 56 -37Z',fade(-44,-18,48,-9,pine,jade,pine),ink,2.2);
    });
    rig.part(0.26, 'fold', ()=>{
      both(()=>{
        p('M0 -7Q42 -7 57 -34L54 -24L59 -26Q45 -2 0 1Z',gold,ink,1.17);
        jewel(29,-7,1.24);
        lotus(53,-3,.52);
      });
    });
    rig.part(0.48, 'drop', ()=>{
      oval(0,-35,57,19,paper,ink,2);
      oval(0,-35,53,16,bronze,gold,1.64);
      oval(0,-34,48,13,fade(0,-47,0,-25,'#d65c32','#ffad35',sun),ink,1.35);
    });
    rig.part(0.61, 'lock', ()=>{
      p('M-13 -16L0 -10L13 -16L11 -1L0 11L-11 -1Z',dye,ink,1.37);
      jewel(0,-4,1.31);
    });

    rig.live(0.73, 'drop', ()=>{
      light(0,-48,43,gold,.61);
      for(const i of [-1,1]){
        line('#fe8d2f',6.8,i*26,-53,i*22,-50,i*19,-33);
        line(paper,2,i*26,-54,i*22,-51,i*19,-34);
        oval(i*19,-33,6+sin(5*t+i)*3,2.7,null,paper,1.2);
      }
      at(0,-43+11*sin(1.8*t)-9*rig.kick,1.71,0,blade,1.71);
      light(0,-57,18,sun,.4);star(0,-90+sin(4*t)*12,4.3,white);
      for(let i=0;i<9;i++){
        const v=(t*.39+i*.11)%1;
        star(34*cos(i*29)+4*sin(i+v*4),-31-v*50,1.2+1.6*sin(Math.PI*v),sun);
      }
    }, {cy:0});
  }
  function watchtowers(t,rig) {

    rig.part(0, 'bed', ()=>{
      dais(0,4,1.34);
    });
    rig.part(0.43, 'fan', ()=>{
      p('M-43 -36V-76Q-34 -103 0 -104Q34 -103 43 -76V-36L0 -12Z',
        fade(0,-99,0,-23,'#1d254f','#334678',violet,peach),ink,2.2);
      p('M-42 -65Q0 -139 42 -65',null,sun,2);
      for(let i=0;i<43;i++)oval(33*sin(44*i),-40-49*cos(i*74)**2,.85,.73,paper);
    }, {cy:-36});
    rig.part(0.23, 'hoist', ()=>{
      both(()=>{
        boulder(45,-15,.71);
        p('M32 -21L35 -70H57L63 -22L47 -13Z',paper,ink,1.9);
        p('M41 -24L42 -60L51 -65L53 -27L47 -19Z',deep,ink,1.15);
        jewel(47,-34,1.23);
        p('M8 -19L32 -35L35 -31L17 -13Z',paper,ink,1.45);
        cloud(42,-4,.92);
      });
    });
    rig.part(0.34, 'raise', ()=>{
      p('M-25 -4L-15 -23V-38H15V-23L25 -4L0 3Z',shade,ink,2);
      p('M-12 -10L-7 -29H7L12 -10L0 2Z',dye,ink,1.4);
    });
    rig.part(0.57, 'drop', ()=>{
      oval(0,-32,34,14,paper,ink,1.9);
      oval(0,-34,29,10,deep,gold,2);
    });
    rig.part(0.68, 'grow', ()=>{
      jewel(0,-13,1.22);
      lotus(0,3,.82);
    });

    for(const side of [-1,1]){
      const deployed=rig.engage(side>0?.32:.08);
      rig.part(.53+.065*side,'drop',()=>{
        Art.brush.at(0,0,side,1,()=>{
          shrine(45,-47,.67);
          p('M45 -86L41 -96L45 -110L49 -96Z',sun,ink,1.3);
          jewel(45,-95,.91);
        });
      },{y:8*(1-deployed)-deployed*(5+5*sin(1.72*t+side*1.2))});
    }
    rig.live(0.78, 'lock', ()=>{
      at(0,-65,1,0,()=>{
        // The Dipper slowly turns between the two observatories.
        light(0,0,34,'#70afff',.62);
        const dippers=[[-22,11],[-16,2],[-7,0],[1,-8],[16,-13],[19,-2],[9,4]];
        at(0,0,1,.35*sin(t*.56),()=>{
          line(aqua,1.7,...dippers.flat(),1,-8);
          for(let i=0;i<dippers.length;i++)star(...dippers[i],2.6+sin(t*2.85+i),paper);
        });
        at(0,0,1,t*.4,()=>ring(0,0,28,0,8));
        for(let j=0;j<3;j++)at(0,0,1,j*Math.PI*2/3-t*.55,()=>{
          jewel(0,-27,.84,sun);
        });
        star(0,-40,6+sin(t*2));
      });
    }, {cy:-65});
  }
  function ingot(x,y,s){
    at(x,y,s,0,()=>{
      p('M-12 -9Q-5 -4 0 -6Q5 -4 12 -9L9 -2L5 2H-5L-9 -2Z',gold,ink,1.55);
      oval(0,-6,6.6,4.3,sun,bronze,.92);
      oval(-1,-7,3.6,1.9,white);
      line(bronze,1,-7,-2,0,0,7,-2);
    });
  }
  // Clouds carry bullion to a jade vessel. Suspended crystals sort the offerings.
  function treasury(t,rig){

    rig.part(0, 'bed', ()=>{
      dais(0,6,1.22);
    });
    rig.part(0.25, 'grow', ()=>{
      both(()=>{
        boulder(47,-4,.49);
        p('M26 2Q49 -26 50 -77L60 -66L56 -47L64 -51L55 -15L44 -1Z',
          fade(31,-6,61,-67,jade,paper,shade),ink,1.69);
        p('M51 -34L59 -43L53 -20L44 -6L39 -5Z',dye,ink,1.12);
        jewel(54,-58,1.09);
        line(gold,1,55,-46,61,-27);jewel(61,-26,.63,sun);
      });
    });
    rig.part(0.14, 'hoist', ()=>{
      p('M-41 -39Q-45 -14 -17 -6L-24 1Q0 10 24 1L17 -6Q45 -14 41 -39Z',
        fade(-38,-15,38,-20,pine,paper,mist,jade,pine),ink,2.1);
      p('M-40 -31Q0 -7 40 -31L35 -19Q0 -2 -35 -19Z',deep,ink,1.35);
    });
    rig.part(0.39, 'fold', ()=>{
      both(()=>{
        p('M4 -7L7 -23L26 -29L17 -14Z',dye,ink,1.32);
        line(sun,1.25,9,-12,11,-20,19,-23);
        cloud(42,1,.76,-1);
        ingot(34,4,.91);ingot(50,-1,.76);
      });
    });
    rig.part(0.5, 'drop', ()=>{
      oval(0,-37,45,16,gold,ink,1.9);
      oval(0,-39,43,13,sun,bronze,1.3);
      oval(0,-39,37,10,fade(-27,-46,25,-36,pine,deep,dye),ink,1.35);
    });
    rig.part(0.62, 'hoist', ()=>{
      for(let i=-2;i<=2;i++)ingot(i*14,-33-i*i*.91,.82);
      jewel(0,-17,1.52);jewel(0,1,.63,sun);
    });
    rig.live(0.76, 'hoist', ()=>{
      const phase=t*1.36;
      light(0,-59,36,sun,.45);
      oval(0,-66,45,12,null,gold,1.2);
      for(let n=0;n<3;n++){
        const a=phase+n*tau/3;
        ingot(43*cos(a),-64+11*sin(a),.7+.14*sin(a));
      }
      at(0,-68+2*sin(t*2),.96,0,()=>{
        p('M0 -29L17 -12L13 8L0 22L-13 8L-17 -12Z',dye,ink,1.93);
        p('M0 -29L17 -12L4 -6L-17 -12Z',mist,ink,1.2);
        p('M0 -28L4 -6L-16 -12Z',paper,null);
        p('M4 -6L16 -12L12 7L0 21Z',deep,ink,1.08);
        line(gold,1.4,-13,7,2,3,13,7);
        jewel(3,-3,1.22,sun);star(-9,-12,3.6+sin(t*3),white);
      });
    });
  }
  const landmarks={base:palace,house:pond,barracks:forge,temple:cherry,roost:portal,tower:mirrorTower,relic:armillary,forge:crucible,shrine:watchtowers,depot:treasury};
  function building(e,t,team,rig) {setup(e,team);landmarks[e.type](t,rig);}
  Art.register(2,{unit,building});
})();
