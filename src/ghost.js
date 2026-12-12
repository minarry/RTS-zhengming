// 鬼族 · Painted paper offerings, lacquered wood, bronze, and the cold fire of the underworld.
(() => {
  'use strict';
  const {path,line,oval,at,mirror,fade,glow,glint,sprite}=Art.brush;
  const ink='#1b142a', coal='#2a2040', violet='#554883', lilac='#a397cd',
    bone='#fff0c3', paper='#fffde3', ash='#bba1a8', ochre='#b36842',
    gold='#edb957', gleam='#ffeb9f', cinnabar='#de3837', scarlet='#ff7140',
    wine='#721d39', jade='#60f6c4', mint='#e6ffe6', cold='#218690';
  const {sin,cos,PI}=Math;
  const p=(d,f,s=ink,w=1.55)=>path(d,f,s,w);
  const f=(d,col)=>path(d,col,null);
  const put=(x,y,s,fn,a=0)=>at(x,y,s,s,fn,a);
  const rim=(x,y,w,h,c,s=ink,l=1.5)=>oval(x,y,w,h,c,s,l);
  const gem=(x,y,s,col)=>put(x,y,s,()=>{
    p('M0 -5L4 0 0 5 -4 0Z',col,ink,1);
    f('M0 -4L-2.9 0 0 1Z',paper);
  });
  function fire(x,y,s,t) {
    at(x,y,s*(1+.08*cos(7*t)),s*(1+.13*sin(6*t)),()=>{
      glow(0,-5,14,'#30ffd964');
      p('M0 1C-6 1 -8 -5 -3 -11Q-3 -7 -1 -8C-3 -15 4 -16 2 -21C11 -16 1 -11 5 -7Q7 -9 7 -11C10 -4 6 1 0 1Z',jade,cold,.85);
      f('M0 0Q-4 -2 -1 -7L0 -5 3 -12Q2 -6 4 -5Q4 0 0 0Z',mint);
    },.13*sin(t*5));
  }
  function talisman(x,y,s,a=0) {
    put(x,y,s,()=>{
      p('M-3 -1H3V15L-3 16Z',gleam,ink,.8);
      line(cinnabar,1.1,-2,1,2,1,0,3,0,11,-1,13);
      line(cinnabar,.9,-2,7,2,5,1,9,-2,10);
    },a);
  }
  function lantern(x,y,s,t,red=false) {
    put(x,y,s,()=>{
      line(gold,1.5,0,-10,0,13);
      p('M-4 8L1 8 3 16 0 15 -2 18Z',cinnabar,ink,1);
      glow(0,0,19,red?'#ff5f4478':'#55ffdca0');
      p('M-5 -7Q-12 -1 -6 6Q0 9 6 6Q12 0 5 -7Z',red?cinnabar:cold);
      rim(-1,0,5.6,7,red?scarlet:jade,null);
      rim(-2,-1,2.7,5,red?gleam:mint,null);
      path('M-7 -3Q0 -1 7 -3M-7 2Q0 4 7 2',null,'#77446099',.72);
      for(const i of [-1,1])rim(0,7*i,5.3,1.45,gold,ink,1);
      glint(-2,-1,1.5+.75*sin(4*t),paper);
    },.12*sin(3*t));
  }
  // Painted dots and a tiny folded paper cap distinguish the servants from living units.
  function servant(team) {
    p('M-6 -26L6 -27 11 -7 2 -3 -2 -8 -9 -5Z',team.col);
    f('M-6 -23L3 -11 -3 -6 -8 -8Z',team.mid);
    line(bone,1.5,-5,-24,4,-15,7,-23);
    line(ink,2.4,-7,-12,8,-14);gem(2,-13,.59,gold);
    p('M-10 -37L-6 -43 8 -41 11 -32 7 -22 -5 -22 -11 -29Z',bone);
    f('M-10 -34L-5 -30 -4 -23 -9 -28Z',ash);
    f('M-5 -36L7 -38 9 -32 4 -26 -3 -30Z',paper);
    p('M-10 -34L-14 -39 -7 -38 -3 -45 10 -40 13 -35 7 -36 -2 -35Z',ink);
    f('M-9 -38L-4 -44 9 -40 0 -39Z',violet);
    line(cinnabar,2,-10,-36,9,-38);
    rim(1,-41,2.5,2.4,cinnabar,ink,.6);
    for(const x of [-1.5,6.5]) {
      oval(x,-31,1.35,2,ink);oval(x+(x<0?-2:1),-27.6,1.9,1.4,cinnabar);
    }
    line(wine,1,1,-26,3,-25,5,-26);
  }
  function worker(e,t,T,a) {
    for(const i of [-1,1])put(i*4+i*a.step*3,0,.94,()=>p('M-2 -9H2V-4L5 -2V0H-3Z',bone));
    const lean=a.work*3;
    put(lean,lean*.45,1,()=>sprite('ghostKid'+e.team,16,48,2,()=>servant(T),3),a.work*.09);
    at(6,-18,1,1,()=>{
      p('M-2 -3L9 -6 12 0 0 5Z',T.col);
      line(ink,3.1,8,8,10,-14);line(gold,1.3,8,8,10,-14);
      p('M3 -14L14 -18 16 -14 6 -10Z',ash);
      line(paper,1,5,-14,14,-17);rim(9,-2,2.7,2.7,bone);
    },.13+.99*Math.max(a.swing,a.work));
    p('M-5 -24L-14 -14 -12 -8 -6 -12 -3 -18Z',T.mid);
    talisman(-14,-14,.56,-.25);
  }
  function bailiff(T) {
    p('M-6 -32L8 -31 10 -19 17 -7 11 -10 7 -4 -4 -9 -17 -3 -12 -11 -20 -10 -11 -20Z',coal);
    f('M-8 -28L4 -19 -13 -9 -9 -17 -16 -12Z',violet);
    p('M-7 -30L8 -27 4 -20 11 -8 0 -10 -8 -6 -5 -19Z',T.col);
    f('M-5 -18L1 -15 -5 -9 -2 -16Z',T.mid);
    line(gold,2,-7,-17,7,-19);gem(3,-18,.8,cinnabar);
    p('M-12 -43L10 -41 7 -28 -2 -23 -10 -28Z',ink);
    p('M-6 -40L11 -42 9 -32 5 -28 0 -29 -6 -34Z',bone,ink,.9);
    f('M-4 -36L2 -35 0 -32 -3 -33Z M6 -35L10 -37 9 -33 7 -32Z',ink);
    line(cinnabar,1.6,3,-33,3,-30,7,-27,4,-24);
    p('M-13 -38L-14 -42 -10 -43 -9 -56 1 -59 9 -56 9 -44 13 -43 13 -39 4 -40Z',coal);
    f('M-9 -54L0 -57 -4 -46 -9 -44Z',violet);
    path('M-10 -45Q-2 -48 9 -46',null,T.col,2.9);
    talisman(3,-55,.73,.04);
    p('M-8 -30Q-16 -30 -18 -19L-12 -13 -7 -19 -3 -25Z',T.mid);
    line(T.hi,2,-16,-22,-13,-26,-9,-26);
    rim(-12,-15,3.2,3.2,bone);
  }
  function melee(e,t,T,a) {
    for(const i of [-1,1])put(i*5+i*a.step*4,0,1,()=>p('M-2 -11H2L3 -4 7 -3 6 0H-3Z',coal));
    sprite('ghostBailiff'+e.team,24,62,2,()=>bailiff(T),3);
    const x=14+12*a.swing,y=-25+4*sin(t*4)-5*a.swing;
    line(ink,10,7,-25,x,-22);line(T.col,6.5,7,-25,x,-22);
    rim(x,-22,3,3,bone);
    for(let i=0;i<10;i++) {
      const u=i/9;
      put(-13+(x+18)*u,-14+(y+14)*u+(13-a.swing*6)*sin(PI*u),1,()=>{
        rim(0,0,3.5,i%2?1.3:2.4,null,ink,2.65);rim(0,0,3.5,i%2?1.3:2.4,null,i%2?lilac:bone,1.15);
      },.62-1.9*u);
    }
    put(x+6,y-2,1,()=>{
      p('M-4 -1L-6 -10 -2 -6Q8 -6 3 -13Q14 -9 7 -1L1 2Z',violet);
      gem(1,-3,.75,jade);
    },.25+a.swing);
  }
  function lady(T) {
    p('M-6 -49Q-14 -46 -15 -34T-25 -17Q-19 -17 -16 -21Q-16 -14 -20 -7Q-7 -8 -3 -20L9 -28Q15 -41 8 -47Z',ink);
    f('M-5 -47Q-12 -42 -12 -32L-18 -23Q-11 -27 -8 -35L-7 -29Z',violet);
    p('M-4 -33L6 -31Q16 -24 6 -16Q6 -7 14 -5Q5 -3 3 -5Q0 2 -9 1L-5 -4L-20 -1Q-8 -10 -10 -19Z',wine);
    f('M-3 -25L4 -23Q7 -18 1 -13L4 -7 -3 -9 -15 -4Q-7 -11 -3 -25Z',cinnabar);
    line(scarlet,1.6,-13,-6,-5,-12,-3,-19);
    p('M-8 -33L-1 -34 7 -30 3 -23 0 -21 -6 -21 -12 -10 -17 -15 -13 -28Z',T.col);
    f('M-8 -28L-10 -19 -15 -15 -15 -19Z',T.mid);
    line(bone,1.5,-6,-32,2,-25,6,-31);
    line(gold,2.3,-7,-21,5,-23);gem(1,-22,.64,cinnabar);
    p('M-7 -43Q3 -52 10 -44L9 -38Q9 -31 3 -31Q-5 -31 -7 -43Z',paper);
    f('M-3 -40L3 -38 -2 -38Z M6 -38L10 -40 9 -38Z',ink);
    line(cinnabar,1.7,4,-34,5,-34);
    p('M-8 -30Q-9 -41 -11 -43Q-10 -52 0 -51Q12 -52 11 -41Q6 -42 4 -46Q5 -43 -3 -41Z',ink);
    rim(-3,-51,6.7,5.5,coal);line(violet,1.5,-6,-53,-3,-55,0,-54);
    line(gold,1.5,-14,-50,7,-47);
    for(let i=0;i<5;i++)oval(-9+3*cos(i*1.256),-47+3*sin(i*1.256),2.6,2.6,cinnabar);
    oval(-9,-47,2,2,gleam);
    line(gold,1,-9,-44,-10,-35);gem(-10,-36,.5,T.col);
  }
  function ranged(e,t,T,a) {
    const sway=3*sin(3*t);
    p('M-9 -27Q-16 -31 -24 '+(-24+sway)+'L-17 -25Q-14 -20 -5 -21Z',T.col);
    put(0,-2+a.bob*1.4,1,()=>sprite('ghostBride'+e.team,29,60,4,()=>lady(T),3));
    put(5,-30,1,()=>{
      p('M0 -3L11 -5 12 3 8 13 1 11 4 4Z',cinnabar);
      line(gold,1.6,3,9,7,11,10,4);rim(12,-3,2.4,2.4,bone);
      line(ochre,2.6,10,0,17,-13);line(gold,1.1,11,-1,17,-13);
      line(ink,1.2,17,-13,20,-7);
      lantern(20,0,.92,t);
    },a.swing*.47);
  }
  function carriage(T) {
    // Octagonal lacquered sedan, closed silk curtains and a gilt bridal knot.
    p('M-23 -47L22 -48 18 -19 -16 -16Z',wine);
    p('M-22 -46L10 -44 8 -18 -18 -20Z',cinnabar);
    p('M-17 -43L6 -42 5 -27 -14 -28Z',ink,gold,1.4);
    for(const x of [-12,-7,-2,3])line(ochre,1,x,-41,x,-28);
    f('M-8 -33L-5 -36 -2 -33 2 -32 -1 -30 -8 -30Z',jade);
    p('M-18 -42Q-10 -38 -16 -32L-10 -26 -19 -28Z M4 -42Q-5 -37 2 -31L-4 -27 6 -26Z',cinnabar,wine,1);
    p('M12 -45L20 -45 18 -24 14 -22Z',T.col);
    talisman(16,-42,.72,.05);
    p('M-28 -48Q-12 -53 -4 -62L5 -60Q12 -52 27 -52L21 -45 8 -42 -20 -44Z',wine);
    f('M-23 -48Q-12 -52 -4 -61L5 -59 8 -46Z',cinnabar);
    line(scarlet,2,-19,-49,-5,-58,0,-55);
    path('M-27 -48L8 -45 27 -52',null,gold,1.8);
    for(const x of [-27,27]){line(gold,1.5,x,-50,x,-36);gem(x,-38,.9,T.col)}
    gem(-1,-62,1,gold);
    p('M-23 -24L10 -22 23 -26 22 -19 9 -15 -23 -18Z',T.col);
    line(gold,1,-23,-19,10,-16,21,-19);
    for(let i=0;i<6;i++)oval(-4+4*cos(i*PI/3),-46+3*sin(i*PI/3),3.6,3.6,scarlet);
    gem(-4,-46,.78,gold);
    line(ink,4.3,-37,-15,37,-19);line(ochre,2,-37,-16,37,-20);
  }
  function heavy(e,t,T,a) {
    const stride=a.step*2.5;
    for(const i of [-1,1]){
      const x=i*24;
      for(const d of [-1,1])line(ink,3,x+3*d,-8,x+3*d+stride*i*d,0);
    }
    put(0,-Math.abs(stride),1,()=>{
      sprite('ghostSedan'+e.team,40,70,0,()=>carriage(T),3);
      for(const i of [-1,1])put(i*25,-1,.59,()=>sprite('ghostKid'+e.team,16,48,2,()=>servant(T),3),i*.055+a.swing*.17);
      fire(2,-19,.52,t);
      lantern(31,-34,.56,t,true);
    },a.step*.035);
  }
  function granny(T) {
    p('M-6 -31L6 -26Q14 -21 7 -3L-17 -1Q-21 -16 -14 -27Z',T.dark);
    f('M-12 -25L-8 -21 -14 -6 -17 -7Z',lilac);
    p('M-14 -31L2 -34 11 -26 4 -19 -4 -22 -11 -16 -20 -21Z',T.col);
    line(gold,1.8,-16,-21,-11,-20,-3,-25,3,-23);
    p('M-10 -37L-6 -45 5 -43 9 -34 13 -31 8 -31 5 -27 -1 -28Z','#d29878');
    f('M-4 -39L5 -39 9 -33 3 -32 1 -30Z',bone);
    line(ink,1.6,0,-35,5,-36);line(wine,1.2,3,-30,7,-30);
    rim(-11,-47,7,7,ash);
    line(gold,1.8,-20,-48,-2,-44);
    p('M-11 -28Q-19 -35 -10 -43Q-2 -53 10 -43L7 -39Q1 -43 -3 -37Q-9 -30 -6 -25Z',ash);
    f('M-12 -35Q-10 -47 1 -46L7 -43Q-4 -44 -7 -37L-10 -29Z',paper);
    gem(-11,-42,.85,cinnabar);
    p('M-17 -22L-10 -23 -4 -11 -13 -8Z',T.col);
    line(T.col,1.9,-17,-8,-16,-4,-9,-5);
    rim(-8,-15,3.8,3.2,bone);
    for(const x of [0,17])line(ink,3,x,-6,x-2,1);
    p('M-7 -16L24 -16Q26 3 3 -2Q-7 -5 -7 -16Z',coal,gold,1);
    f('M-6 -12L-2 -8 7 -5 1 -5 -5 -8Z',violet);
    rim(8,-16,17,5.6,ochre,ink,1.5);
    rim(8,-16,14,4,jade,cold,1);
    gem(9,-7,.75,T.col);
    for(const x of [-8,24])rim(x,-12,2.6,3.5,null,gold,1.3);
  }
  function mage(e,t,T,a) {
    sprite('ghostSoup'+e.team,30,57,4,()=>granny(T),3);
    for(let i=0;i<3;i++){
      const u=(i/3+t*.81)%1;
      oval(12+i*4+sin(9*u),-16-17*u,2.7*(1-u),2.7*(1-u),mint,cold,.6);
    }
    put(6,-16,1,()=>{
      line(ink,4,0,0,9,-21);line(gold,1.6,0,0,9,-21);
      rim(10,-22,4.5,2.8,ochre);rim(10,-23,3.8,1.45,jade,null);
      fire(10,-23,.56,t);
    },a.swing*.52+.24*cos(t*3));
    glow(6,-17,16,'#77ffcd72');
  }
  function eye(x,y,s,angle=0) {
    put(x,y,s,()=>{
      p('M-9 0Q0 -10 9 0Q0 10 -9 0Z',bone,ink,1.8);
      rim(0,0,3.8,4,jade,ink,1);oval(.4,.2,1.5,3.2,ink);oval(-1.2,-2,1.13,1.13,paper);
    },angle);
  }
  function paperWing(T) {
    p('M0 -10Q19 -31 54 -30L48 -23 49 -11 41 -13 38 -5 29 -7 23 3 7 7Z',bone);
    p('M1 -10Q19 -31 54 -30L49 -24 23 -13 8 1Z',T.col);
    f('M13 -16Q30 -28 49 -27L24 -20Z',T.hi);
    f('M4 -7L47 -22 48 -13 39 -16 35 -7 30 -10 22 1 8 5Z',cinnabar);
    line(ink,1.8,7,0,47,-23);line(gold,1,6,-2,47,-24);
    eye(33,-18,.89,-.33);eye(18,-10,.76,-.43);
    line(ochre,1,40,-12,45,-2);
    gem(45,-2,.91,gold);
  }
  function flyer(e,t,T,a) {
    put(a.swing*5,-54+5*a.swing,1,()=>{
      mirror(()=>{
        const u=3*sin(t*4);
        p('M0 5Q19 6 27 22Q37 30 '+(46+u)+' 19L39 32 36 29Q25 41 16 21L4 19Z',T.col);
        path('M2 7Q20 10 22 21Q28 33 37 26',null,T.mid,2);
        put(0,-2,1,()=>sprite('ghostWing'+e.team,56,34,10,()=>paperWing(T),3),sin(t*6)*.19);
      });
      p('M-4 -19L4 -19 16 23 4 20 0 29 -4 20 -18 24Z',coal);
      mirror(()=>{line(gold,1.7,0,0,13,19,1,15);eye(6,10,.74,.3)});
      p('M-10 -9Q-17 -18 -10 -29L-4 -22 2 -31 6 -22 14 -27 11 -11 17 -4 8 1 0 4 -13 -4Z',cinnabar);
      f('M-8 -22L0 -16 11 -22 6 -13 1 -14 -6 -11Z',scarlet);
      eye(1,-8,1.18);gem(1,-20,.79,gold);
      talisman(0,2,1,.2*cos(t*5));
      glint(-1,-10,2+3*a.swing);
    },.14*a.bob);
  }
  function imp(T) {
    p('M-14 -12Q-10 -23 -1 -16L5 -8 2 -3 -8 -4 -17 -2 -10 -8Z',T.mid);
    f('M-12 -12Q-10 -18 -3 -16L-8 -13 -8 -8Z',lilac);
    p('M-11 -15L1 -22 8 -15 3 -9 -5 -10Z',T.col);
    p('M-6 -14L-8 -27 -3 -24 -2 -31 3 -26 11 -29 11 -22 16 -19 12 -11 5 -9Z',ash);
    f('M-4 -22L0 -25 7 -22 10 -24 11 -20 12 -14 2 -13Z',bone);
    f('M-2 -20L4 -18 3 -15 -1 -16Z M7 -18L11 -20 10 -16 7 -16Z',ink);
    rim(6,-10,5.5,6.4,ink,ink);
    f('M1 -13L4 -14 3 -10Z M7 -14L10 -14 9 -11Z',paper);
    oval(6,-7,3,1.4,cinnabar);
  }
  function vanguard(e,t,T,a) {
    for(let i=0;i<3;i++){
      const x=[2,-19,13][i],y=[-22,-5,2][i],u=sin(t*5+i*3.8);
      put(x+(i===2?8:3)*a.swing,y+u*2,i===0?1.1:1,()=>{
        fire(-9,-17,.82,t+i);
        sprite('ghostImp'+e.team,19,34,4,()=>imp(T),3);
        const hand=5+u*4+4*a.swing;
        line(ink,6,-7,-10,-5,-3,hand,-1);
        line(T.col,3,-7,-10,-5,-3,hand,-1);
        line(bone,1.2,hand-2,-1,hand+3,-2,hand,0,hand+2,1);
      },.12*u);
    }
  }
  function judge(T) {
    p('M-14 -40L11 -44 24 -27 18 -21 22 -5 7 -9 -4 -3 -23 -6 -18 -23 -26 -31Z',wine);
    p('M-9 -40L10 -38 16 -5 -6 -1 -18 -8Z',cinnabar);
    f('M-9 -31L-13 -9 -4 -5 -3 -19Z M4 -29L8 -7 16 -8Z',scarlet);
    p('M-12 -37L3 -31 17 -38 13 -23 4 -21 8 -8 -2 -4 -6 -17 -13 -14Z',T.col);
    line(gold,2.6,-12,-21,-3,-19,15,-23);gem(4,-21,1,T.dark);
    p('M-13 -50L13 -53Q20 -38 10 -34L10 -28 6 -31Q5 -23 -4 -22L-2 -30 -11 -28 -9 -36Z',ink);
    f('M-8 -47L14 -48 11 -37 5 -36 1 -38 -5 -36Z',cinnabar);
    f('M-7 -47L4 -43 2 -40 -7 -43Z M8 -42L15 -47 14 -43 9 -40Z',ink);
    line(jade,1.8,-2,-41,2,-40);line(jade,1.8,9,-41,12,-42);
    line(violet,1.4,-7,-35,-7,-32,-4,-33,-3,-30,4,-33,2,-28);
    p('M-11 -50L-28 -54 -29 -58 -11 -55 -11 -64 4 -68 13 -63 13 -56 28 -61 26 -56 14 -51 14 -47 -10 -46Z',coal);
    f('M-10 -63L3 -66 -4 -55 -10 -54Z',violet);
    line(gold,1.6,-11,-49,12,-50);gem(3,-57,1.3,T.col);
    p('M-11 -39Q-26 -44 -28 -30L-22 -12 -7 -18 -8 -30Z',T.mid);
    line(T.hi,1.8,-25,-30,-20,-15,-12,-18);
    p('M-32 -32L-10 -30 -6 -9 -29 -12Z',bone);
    for(let i=0;i<3;i++)talisman(-26+5*i,-28,.74,-.12);
    for(let i=0;i<2;i++){line(ink,4,-32+3*i,-32+i*20,-9+3*i,-30+i*20);line(ochre,2,-32+3*i,-32+i*20,-9+3*i,-30+i*20)}
  }
  function sage(e,t,T,a) {
    sprite('ghostJudge'+e.team,35,70,4,()=>judge(T),3);
    put(15,-28,1,()=>{
      p('M-6 -7L10 -8 15 5 0 9Z',cinnabar);
      line(gold,1.6,0,6,11,2,10,-6);
      line(ink,5,8,17,12,-18);line(ochre,2.4,8,17,12,-18);
      p('M9 -18Q5 -26 17 -35Q15 -31 17 -23L14 -17Z',bone);
      f('M9 -25L14 -32 17 -35 16 -28 13 -23Z',ink);
      line(gold,2,8,-18,16,-17);
      rim(10,0,4,4,'#c84233');fire(17,-30,.42,t);
    },.04*a.bob+a.swing*.97);
  }
  // A string puppet in an opera headdress. The face changes as the strings tighten.
  function operaMask(red=false) {
    p('M-11 -9Q0 -15 11 -9L10 1Q9 8 0 12Q-9 8 -10 1Z',red?cinnabar:paper,ink,1.7);
    mirror(()=>{
      p('M1 -6L7 -10L11 -6L6 -5L9 -2L4 1L1 -1L3 -3Z',red?ink:cinnabar,null);
      f('M1 -1L9 -4L7 -1L4 0Z',red?gleam:ink);
      f('M10 1L6 2L4 5L7 4L5 8L8 6Z',red?bone:violet);
    });
    gem(0,-6,.73,red?gold:jade);
    p('M-3 6Q0 4 3 6L0 8Z',red?paper:cinnabar,null);
  }
  function actorBody(T) {
    p('M-8 -23Q-11 -16 -3 -13L-15 -3L-2 0L11 -3L17 -9L7 -19L8 -24Z',T.col);
    p('M-6 -23L1 -18L7 -22L3 -10L-7 -4L-3 -15Z',cinnabar,ink,1);
    line(gold,2,-8,-14,-1,-12,9,-15);
    line(T.dark,1.8,-12,-5,-4,-3,6,-6,13,-10);
    gem(1,-13,.67,gold);
    mirror(()=>{
      p('M0 -48C8 -58 21 -59 29 -46Q18 -49 13 -39Q15 -30 9 -28L5 -37Z',ink);
      f('M10 -51Q20 -56 27 -48Q17 -52 9 -46Z',T.col);
      line(gold,1.2,11,-38,13,-28,12,-22);gem(12,-22,.7,T.col);
      for(const [x,y] of [[1,-49],[8,-46],[12,-41],[15,-35]]) {
        rim(x,y,3.5,3.5,cinnabar,ink,1.1);oval(x-1,y-.8,1.5,1.4,scarlet);
      }
    });
    p('M-12 -43L-9 -51L-4 -48L0 -56L5 -47L9 -50L11 -41Z',gold,ink,1.4);
    gem(0,-47,.95,T.col);
  }
  function warden(e,t,T,a) {
    const tilt=.17*cos(t*4)+.12*a.swing;
    const lift=a.swing*6, sway=sin(t*4)*2;
    put(0,-64,1,()=>{
      line(ink,5,-23,0,23,0);line(ochre,2.5,-23,0,23,0);
      line(ink,5,-6,-4,6,4);line(gold,2,-6,-4,6,4);
      for(const i of [-1,1])gem(22*i,0,.76,gold);
    },tilt);
    for(const i of [-1,1]){
      const x=i*20+lift*.52,y=-32+tilt*i*41-lift;
      line(gleam,1.05,i*22,-64+sin(tilt)*i*22,x,y);
      line(ink,8,i*6,-29,x,y);line(cinnabar,5.2,i*6,-29,x,y);
      put(x,y,1,()=>{
        p('M-5 0L5 0Q1 17 11 21Q-3 24 -3 18L-8 24Q-5 12 -5 0Z',bone,ink,1.4);
        f('M1 4Q-4 16 6 20L1 15Z',ash);line(T.col,3,-5,4,4,4);
        rim(0,-2,3,3,gold,ink,1);
      },.24*i+.14*a.bob-a.swing*.38);
      line(ink,4,i*3,-10,i*(4+4*a.step),0,i*(4+4*a.step)+4,1);
    }
    line(gold,1,0,-64,sway,-55);
    put(sway,-8,1,()=>{
      sprite('operaBody'+e.team,31,60,4,()=>actorBody(T),3);
      put(1,-31,1,()=>operaMask(a.swing>.18),.15*a.bob);
      for(const i of [-1,1])glint(i*12,-41,2+sin(t*7+i));
    },tilt*.41);
  }
  // Blank porcelain, timber joints and paper seals bound to the core.
  function effigy(T) {
    p('M-29 -53L-21 -66H23L30 -36L16 -17L14 -6L-15 -10L-22 -27Z',coal,ink,2.6);
    mirror(()=>{
      p('M4 -38L20 -57L28 -41L15 -19L11 -8L0 -14Z',violet,ink,2);
      p('M0 -41L24 -53L18 -34L20 -25L6 -13L0 -17Z',T.mid,ink,1.8);
      line(T.col,2.8,4,-32,17,-40,13,-30);
      for(let i=0;i<3;i++)line(ochre,2,6,-15-i*4,15,-19-i*4);
      p('M18 -51L12 -70L25 -81L36 -74L37 -56Z',wine,ink,1.7);
      talisman(21,-73,1.03,-.35);
      put(27,-62,1,()=>operaMask(true),.35);
      talisman(23,-51,.9,-.24);
    });
    // Cracked, featureless egg shell with a sealed forehead.
    p('M-24 -62Q-28 -83 -9 -88L6 -86Q24 -85 23 -64L16 -48L4 -39L-7 -41L-18 -49Z',
      fade(-19,-74,13,-57,ash,bone,paper,bone),ink,2.5);
    f('M-19 -63Q-14 -46 3 -42L-5 -43L-16 -51Z',ash);
    p('M17 -80L13 -67L18 -62L10 -51L14 -61L10 -66Z M-20 -57L-12 -61L-6 -52L-12 -57Z',coal,null);
    p('M-20 -82Q3 -80 20 -79L22 -73L-22 -76Z',cinnabar,ink,1.6);
    talisman(0,-85,1.42,.14);
    p('M-13 -33L1 -41L15 -33L9 -21L-1 -17L-13 -25Z',wine,gold,1.5);
    eye(1,-29,1.12);
    line(cinnabar,3.5,-16,-17,0,-11,15,-17);
  }
  function titan(e,t,T,a) {
    for(const i of [-1,1])put(i*11+i*a.step*4,1,1,()=>{
      p('M-8 -22L8 -20L7 -8L12 -4L10 0L-9 0L-11 -10Z',rock,ink,2);
      line(gold,2.4,-9,-7,8,-9);line(ink,2,-5,-7,-5,0);
    });
    put(-1+a.swing,-1,.96,()=>{
      for(const i of [-1,1])fire(29*i,-67,.87,t+i);
      sprite('noFace'+e.team,42,92,6,()=>effigy(T),2.5);
      glow(1,-29,14+sin(t*3)*3+10*a.swing,'#8bffd570');
      mirror(i=>{
        const swing=i>0?a.swing:0;
        put(30-swing*5,-45-5*swing,1,()=>{
          rim(0,0,10,10,stone,ink,2);
          rim(0,0,6,6,T.col);gem(0,0,.62,gold);
          p('M-8 8L6 6L13 21L8 27L-5 24Z',ochre,ink,1.8);
          for(let j=0;j<3;j++)line(ink,1.6,-6+j,12+j*4,7+j,9+j*4);
          put(1,23,.96,()=>{
            p('M-14 -8L1 -12L14 -8L11 14L3 17L-9 12Z',violet,ink,2);
            p('M-13 -6L10 -6L13 7L5 11L-14 5Z',T.col,ink,1.8);
            for(let k=-1;k<3;k++){
              const x=k*5;
              p('M'+(x-4)+' 1l4 1l2 10l-5 1Z',bone,ink,1.3);
            }
            line(gold,2,-11,-5,1,-8,11,-6);gem(0,-6,.79,cinnabar);
          },-.16+.22*a.step);
        },(.08*i*a.step+.14*sin(t*3)*i)*(1-swing)-.41*swing-.025);
      });
      talisman(-5,-16,.95,.18*cos(t*4));talisman(4,-15,.83,-.27*cos(t*4));
    },a.step*.05+.07*a.swing);
  }
  function skiff(T){
    p('M-36 -19Q-20 -8 20 -12L36 -20L31 -8L20 -2L-22 0L-31 -7Z',wine,ink,1.9);
    p('M-33 -13Q4 -5 33 -15L21 -4L-22 -2Z',T.mid,ink,1.35);
    path('M-34 -16Q-6 -6 34 -18',null,gold,1.45);
    line(T.col,2,-24,-7,-5,-5,23,-9);
    gem(2,-8,.87,gold);
    eye(28,-13,.68,-.35);
  }
  function ferryman(T) {
    p('M-12 -39Q-11 -58 4 -51Q15 -46 8 -31L15 -14L-20 -11L-11 -26L-19 -25Z',coal);
    p('M-8 -32L7 -33L10 -15L-12 -10Z',T.col);
    line(wine,2,-9,-20,9,-23);
    p('M-7 -38L5 -32L9 -37L15 -28L4 -23L-2 -29L-15 -25L-19 -32Z',bone,ink,1.5);
    for(let i=0;i<4;i++)line(ochre,1.2,-12+5*i,-34,-16+6*i,-28);
    f('M0 -42L3 -41L2 -38Z M6 -42L10 -44L8 -39Z',jade);
    p('M-23 -42L-3 -57L2 -58L22 -48Q3 -39 -23 -42Z',ochre,ink,1.8);
    f('M-21 -43L-3 -55L1 -57L10 -50Z',gold);
    for(let i=-2;i<3;i++)line(wine,1,-1,-55,i*6,-43-i);
    line(gleam,1.8,-20,-43,2,-44,19,-48);
    talisman(-12,-42,.66,.35);
  }
  function seeker(e,t,T,a) {
    rim(0,-2,35,6,'#52e3d74a',cold,1.35);
    for(let i=0;i<2;i++) {
      const u=(t*1.2+i*.5)%1;
      oval(-28-u*8,-4+7*u,9-8*u,1.03,mint);
    }
    put(0,-1+a.bob*1.5,1,()=>{
      put(-4,1,1,()=>sprite('ferryman'+e.team,26,60,2,()=>ferryman(T),3),.12*a.swing);
      put(10,-26,1,()=>{
        line(ink,4.5,-12,25,9,-29);line(gold,1.9,-12,25,9,-29);
        p('M-10 17L-6 19L-14 30L-18 28Z',ochre);
        line(gold,1,8,-27,14,-27,14,-21);
        lantern(14,-17,.8,t);
      },.16+a.swing*.19+sin(t*3)*.08);
      line(ink,7,2,-30,10,-27);line(T.col,4,2,-30,10,-27);
      rim(10,-27,3.25,3,bone,ink,1.1);
      sprite('ghostBoat'+e.team,38,22,3,()=>skiff(T),3);
    },a.step*.09);
  }
  // A floating midnight warden. Three lanterns light the spirit's winding cloak.
  function nightMask(T) {
    p('M-23 -12Q-3 -28 20 -16L24 -4L16 14L6 21L-5 16L-17 21L-13 9L-25 6L-20 0Z',wine,ink,1.9);
    mirror(()=>{
      p('M8 -15Q17 -15 27 -33Q32 -18 18 -7L10 -6Z',bone,ink,1.8);
      p('M2 -5L17 -11L23 -6L12 -5L21 2L10 7L17 9L5 13L0 8Z',cinnabar,ink,1.35);
      p('M3 -3L18 -5L9 4L4 3Z',ink,ink,1);
      line(jade,2.5,5,0,8,1,13,-3);
      p('M6 8L12 6L10 17Z',bone,ink,1);
      p('M2 -12L16 -25L16 -14L25 -16L16 -7L2 -6Z',T.col,ink,1.55);
    });
    p('M0 -29L8 -11L0 -5L-8 -11Z',gold,ink,1.6);
    gem(0,-15,1.12,T.mid);
    p('M0 2L5 6L0 9L-5 6Z',scarlet,ink,1.2);
  }
  function avatar(e,t,T,a) {
    put(3*a.swing,-67+a.swing*5,.94,()=>{
      const flare=sin(3*t);
      glow(0,0,55,'#bd4cff54');
      for(let i=-3;i<=3;i++)fire(10*i,-20+2.4*i*i,.83+(3-Math.abs(i))*.16,t+i);
      put(1,9,1,()=>{
        p('M-24 -5Q-56 4 -46 37L-35 27L-39 38L-23 28L-19 42L-5 22L7 29L11 18L24 22L13 -6Z',
          fade(1,-8,-22,34,ink,violet,T.mid,cold),ink,2);
        f('M-18 1Q-40 9 -37 26L-28 17L-31 28Q-5 13 4 20L-2 8Z',lilac);
        line(jade,1.5,-27,22,-16,15,-17,23,-5,16);
      },.13*flare);
      sprite('nightMask'+e.team,32,36,25,()=>nightMask(T),2.5);
      mirror(i=>{
        put(35,7+4*flare*i,1,()=>{
          p('M-10 -2L-1 -10L9 -8L13 0L14 13L7 9L5 18L-4 10L-7 14L-12 3Z',T.mid,ink,1.9);
          p('M-7 -1L-2 -5L9 -2L9 4L2 7L-6 5Z',T.col,ink,1.22);
          for(let i=-1;i<=1;i++)put(i*6,8,.96,()=>p('M-3 -2L2 -2Q6 5 1 12L-2 9Z',bone,ink,1.32),-.19*i);
          gem(0,1,.9,gold);
        },.33*i*a.swing+.12*flare);
        line(gold,1.3,21,-8,26,-1,26,16);
        lantern(26,19,.72,t+i,true);
      });
      lantern(2,27,1.07,t);
    },.08*a.bob+.13*a.swing);
  }
  const units={worker,melee,ranged,heavy,mage,flyer,vanguard,sage,warden,titan,seeker,avatar};
  const unit=(e,t,T,a)=>units[e.type](e,t,T,a);

  // Carved masonry and black glazed roofs. Values are in ground-projected pixels.
  const rock='#534962',stone='#817997',edge='#baadbe';
  function dais(w,y,depth=1) {
    at(0,y,w/66,depth,()=>{
      p('M-66 -5V4L-39 18 3 25 43 17 66 4V-6L11 -24 -42 -16Z',rock,ink,2);
      f('M-65 -4L4 3 3 24 -38 17 -65 4Z',stone);
      path('M-39 8V17M-23 10V20M-7 13V22M10 14V23M32 10V18M48 5V14M61 0V6',null,coal,1.3);
      p('M-66 -5L-41 -18 1 -28 41 -19 66 -5 43 9 3 16 -38 9Z',stone);
      f('M-65 -5L-40 -17 1 -27 -36 -14 -59 -4 -32 8 -38 8Z M-31 8L2 11 39 8 3 15Z',edge);
      p('M-53 -5L0 -22 53 -5 2 10Z',rock,coal,1);
      line(stone,1,-30,2,-5,-9,21,-1,8,5);
    });
  }
  function stairs(x,y,s) {
    put(x,y,s,()=>{
      for(let j=0;j<4;j++){
        const w=25-j*2,h=-j*4.5;
        p('M-'+w+' '+h+'v-4l5 -4h'+(w*2-10)+'l5 4v4Z',stone,ink,1.1);
        line(edge,1.7,1-w,h-4,w-1,h-4);
      }
    });
  }
  function roof(x,y,s,T) {
    put(x,y,s,()=>{
      p('M-56 -14Q-50 -5 -39 -9L-22 -17Q-19 -18 -23 -25L-17 -22Q0 -18 18 -22L23 -26Q17 -18 23 -16L39 -9Q53 -5 56 -14L51 -2 42 4 0 10 -43 4 -52 -3Z',coal,ink,2);
      f('M-49 -7Q-34 -6 -19 -19L-1 -18 -7 -12 -1 -7 -12 1 -37 -2Z',violet);
      mirror(i=>{
        for(let k=0;k<7;k++){
          const xx=k*6.7,yy=2-k*.88;
          path('M'+(k*2.8)+' -17Q'+(k*3.2)+' -9 '+xx+' '+yy,null,ink,2.45);
          path('M'+(k*2.8+.8)+' -15Q'+(k*3.2+1)+' -9 '+(xx+1)+' '+(yy-1),null,i===1?violet:lilac,.97);
          rim(xx,yy,2.1,1.85,i===1?rock:lilac,ink,.84);
        }
        path('M0 7L43 1 51 -4',null,gold,2);
        p('M16 -20Q22 -25 22 -29L25 -25 24 -19 28 -22 26 -16 19 -15Z',gold);
        p('M40 -5Q53 -5 57 -18L60 -13 57 -7 61 -9Q53 -1 45 -1Z',gold);
      });
      path('M-20 -20Q0 -16 20 -20',null,T.col,2.6);
      gem(0,-19,1.24,gold);
    });
  }
  function pillar(x,y,s,T) {
    put(x,y,s,()=>{
      p('M-10 0L-6 -12 -6 -50 -10 -59H10L6 -49V-12L10 -3 8 1 -5 3Z',wine);
      line(cinnabar,4,-2,-50,-2,-6);
      p('M-8 -46H8V-17L1 -12 -8 -17Z',T.col);
      f('M0 -45H7V-18L0 -13Z',T.mid);
      gem(0,-30,1.3,gold);
      for(const dy of [-52,-8]){
        p('M-9 '+dy+'v-5h18v5L0 '+(dy+2)+'Z',ochre);
        line(gleam,1.4,-9,dy-5,6,dy-5);
      }
      p('M-10 -6L0 -4 11 -6 12 2 1 5 -11 2Z',stone);
      line(edge,1.6,-9,-5,-1,-3,10,-5);
    });
  }
  function gate(T,rig) {
    rig.part(0, 'bed', ()=>{
      dais(97,-1,1.29);stairs(0,35,1.32);
    });
    rig.wings(.14,i=>{
      put(70,-12,1,()=>{
        p('M-14 2L-15 -63 15 -63 15 1 1 8Z',coal,ink,2);
        f('M-13 -59L0 -48 2 5 -12 0Z',i<0?violet:rock);
        for(let j=0;j<5;j++)line(ink,1.3,-13,-8-j*10,0,-3-j*10,14,-8-j*10);
        pillar(7,11,1.18,T);roof(3,-55,.47,T);
        gem(3,-66,1.6,cinnabar);
      });
    });
    rig.part(0.26, 'raise', ()=>{
      p('M-59 -2V-90L-36 -119 0 -128 38 -120 58 -91V-2L41 6H-36Z',coal,ink,2);
      p('M-40 6V-39Q-38 -75 0 -74Q40 -71 40 -39V6Z',fade(0,-58,0,10,ink,'#274a62',cold,jade),ink,3);
      for(let i=-3;i<=3;i++)line('#58d8d078',1.9,i*8,-22-(i%2)*6,i*8,3);
      rim(0,4,31,5,'#73ffe995',jade,1.5);
    });
    rig.wings(0.4,()=>{
      pillar(49,7,1.46,T);
      p('M53 -26Q65 -44 59 -71L46 -68 39 -48 45 -19 52 -27 61 -13Z',T.col,ink,1.9);
      f('M53 -27L49 -61 59 -68 57 -43Z',T.mid);
      talisman(51,-55,1.15,-.12);
      gem(49,0,1.4,T.col);
    });
    rig.part(0.64, 'drop', ()=>{
      roof(0,-112,.81,T);
    });
    rig.part(0.51, 'drop', ()=>{
      roof(0,-88,1.27,T);
    });
    rig.part(0.76, 'drop', ()=>{
      // The upper jaw makes an arch. The portal glows between two polished ivory tusks.
      p('M0 -106L40 -89 41 -61 30 -44 0 -54 -34 -43 -44 -66 -40 -87Z',wine,ink,2.6);
      mirror(i=>{
        p('M14 -93Q54 -92 66 -129Q68 -91 44 -77L28 -72Z',ash,ink,2.7);
        f('M23 -93Q53 -94 64 -122Q57 -92 32 -83Z',bone);
        line(ochre,1.9,41,-95,48,-85,53,-90,48,-99);
        p('M26 -74L54 -87 43 -65 55 -66 34 -48 27 -51Z',cinnabar,ink,1.9);
        p('M0 -92L16 -97 43 -89 36 -80 26 -82 13 -68 0 -73Z',i<0?scarlet:cinnabar,ink,1.8);
        p('M6 -74L23 -82 34 -78Q26 -61 10 -66Z',ink);
        p('M9 -73L27 -78Q24 -66 13 -69Z',jade,null);
        oval(17,-73,2,3,ink);glint(14,-73,2.1,mint);
        p('M8 -66L32 -65 39 -57 22 -53 19 -45 11 -51 0 -52Z',i<0?cinnabar:wine);
        p('M19 -54L31 -57Q34 -39 20 -26Q23 -42 19 -54Z',ash,ink,2);
        f('M20 -53L27 -54Q28 -43 22 -32Q23 -43 20 -53Z',paper);
        p('M5 -53L14 -53 10 -42Z',bone);
        line(ochre,1.7,33,-54,47,-50,54,-54);
      });
      p('M-6 -79H6L12 -62 7 -58 0 -60 -7 -58 -12 -62Z',cinnabar);
      f('M-5 -77L-1 -64 -9 -62Z',scarlet);
      line(ink,2,-9,-61,0,-64,9,-61);
      gem(0,-92,2.19,T.col);
    }, {y:-6*rig.wave-10*rig.kick});
    rig.part(0.82, 'fan', ()=>{
      for(const i of [-1,1]){
        put(i*56,15,.8,()=>{
          p('M-9 0L-5 -12 -13 -19H13L5 -12 10 -1 0 3Z',coal);
          line(gold,2,-11,-16,11,-16);gem(0,-7,.85,cinnabar);
        });
      }
    }, {cy:-79});
  }
  function shop(T,rig) {
    rig.part(0, 'bed', ()=>{
      dais(49,0,.77);stairs(0,18,.64);
    });
    rig.part(0.22, 'fold', ()=>{
      p('M-32 0V-47L28 -49 36 -1 0 9Z',wine);
      p('M-25 -2V-42H25V-1L1 7Z',ink);
    });
    rig.part(0.6, 'raise', ()=>{
      for(const i of [-1,0,1]){
        put(i*15,2-2*Math.abs(i),.69,()=>servant(i?T:{...T,col:bone,mid:ash}),.1*i);
      }
    }, {x:4*rig.wave,y:3*rig.wave});
    rig.part(0.32, 'raise', ()=>{
      for(const i of [-1,1])pillar(i*32,4,.82,T);
      p('M-32 -12L0 -7 33 -13 30 -4 1 3 -32 -2Z',cinnabar);
      for(let i=-2;i<=2;i++)gem(i*12,-3-Math.abs(i)*2,.8,T.col);
    });
    rig.part(0.49, 'drop', ()=>{
      roof(0,-47,.87,T);
      p('M-20 -54Q0 -49 21 -54L17 -41Q0 -36 -18 -41Z',T.col,ink,1.8);
      path('M-31 -40Q0 -30 31 -40',null,T.mid,2);
    });
    rig.part(0.72, 'fan', ()=>{
      for(const x of [-11,0,11])talisman(x,-49,.91,x*.014);
      for(const i of [-1,1]){
        line(gold,1.3,i*42,-49,i*42,-35);
        talisman(i*40,-15,.93,-.92*i);
      }
    }, {cy:-48});
    rig.part(0.81, 'swing', ()=>{
      p('M-5 -62L-2 -81 2 -75 8 -78 7 -62Z',bone);
      line(cinnabar,1.5,0,-74,4,-69,-3,-68);
    }, {cy:-64,a:rig.wave*.28});
  }
  function stele(x,y,s,T,angle=0) {
    put(x,y,s,()=>{
      p('M-12 -4L-11 -38 -4 -45 7 -44 12 -37 10 -3Z',rock,ink,2);
      f('M-10 -36L-4 -43 3 -42 5 -38 4 -4 -9 -5Z',stone);
      line(edge,1.6,-10,-17,-9,-36,-4,-42,1,-42);
    p('M-7 -34L0 -39 7 -34V-7H-7Z',T.dark,ink,.9);
    path('M-6 -10V-33L0 -37 6 -33V-10',null,T.col,1.35);
    line(T.hi,1.5,-3,-30,3,-30,0,-25,-4,-23,3,-20,-2,-16,2,-13);
      gem(0,-34,.52,gleam);
      p('M-14 -6H12L15 0 1 3 -15 0Z',stone);
      line(edge,1.3,-13,-5,9,-5);
    },angle);
  }
  function tomb(T,rig) {
    rig.part(0, 'bed', ()=>{
      dais(77,-2,1.12);
    });
    rig.part(0.13, 'raise', ()=>{
      p('M-62 -19Q-45 -66 -13 -66L15 -66Q52 -58 59 -14L25 -7 -42 -5Z',rock,ink,2.5);
      f('M-59 -19Q-39 -60 -9 -64L-25 -50 -43 -34 -48 -18Z',stone);
      for(let i=0;i<4;i++)path('M-51 '+(-24-i*7)+'Q0 '+(-40-i*9)+' 50 '+(-24-i*7),null,coal,2);
    });
    rig.part(0.26, 'fold', ()=>{
      stele(-45,-15,.96,T,-.44);stele(44,-12,1.13,T,.38);
    });
    rig.part(0.4, 'hoist', ()=>{
      stele(0,-33,1.51,T);
    }, {y:6*rig.wave-9*rig.kick});
    rig.part(0.31, 'fold', ()=>{
      mirror(()=>{
        p('M11 -65Q26 -62 42 -55L35 -45 28 -48 21 -36 15 -54 10 -55Z',T.col);
        path('M12 -62L30 -55 34 -49',null,T.hi,1.3);
        gem(22,-54,.87,wine);
      });
    });
    rig.part(0.45, 'raise', ()=>{
      p('M-33 6V-18Q-31 -45 0 -48Q27 -46 33 -18V6Z',stone,ink,2);
      p('M-22 7V-20Q-18 -38 0 -36Q21 -36 23 -19V7Z',fade(0,-34,0,7,ink,coal,cold),ink,2);
    });
    rig.part(0.57, 'drop', ()=>{
      for(const x of [-15,-5,5,15])line(ink,3,x,-26,x,6);
    }, {y:-9*(1+rig.wave)});
    rig.part(0.65, 'fold', ()=>{
      for(const x of [-30,30]) {
        p('M'+(x-5)+' -26h10v25l-4 -6 -6 5Z',T.col);
        talisman(x,-26,.8,.13);
      }
      for(let j=0;j<5;j++)put(31*sin((j-2)*.63),-16-26*cos((j-2)*.63),1,()=>{
        p('M-8 -6H8L5 5H-6Z',rock);line(edge,1.3,-7,-6,6,-6)
      },(j-2)*.63);
      gem(0,-42,1.65,T.col);
    });
    rig.part(0.77, 'hoist', ()=>{
      stairs(0,27,1.14);
      stele(-47,10,.89,T,-.19);stele(51,9,.7,T,.34);
      line(ochre,1.6,-61,-33,-34,-24,0,-38,35,-27,64,-30);
      for(const x of [-39,-21,21,39])talisman(x,-35+Math.abs(x)*.23,.84,x*.005);
      for(const x of [-41,41]){
        rim(x,8,8,4,wine);rim(x,6,9,2,gold);
      }
    });
  }
  function bridge(T,rig) {
    rig.part(0, 'bed', ()=>{
      dais(71,-1,1.13);
      rim(0,-2,66,22,fade(0,-21,0,23,ink,cold,'#59cbbd',violet),coal,1.7);
    });
    rig.part(0.23, 'raise', ()=>{
      for(const i of [-1,1]){
        pillar(i*27,-40,1.02,T);
        talisman(i*27,-92,.83,.05*i);
      }
    });
    rig.part(0.59, 'drop', ()=>{
      roof(0,-96,.8,T);
      p('M-16 -99H16L12 -81H-13Z',wine,gold);
      eye(0,-90,1.18);
      path('M-43 -96V-85M43 -96V-85',null,ochre,1.6);
    });
    rig.part(0.14, 'fold', ()=>{
      for(let i=0;i<4;i++)path('M-38 '+(5+i*3)+'Q-14 '+(9+i*3)+' 20 '+(5+i*3),null,'#cdf9df99',1.4);
    });
    rig.part(0.31, 'raise', ()=>{
      // Two staggered balustrades frame the arched stone crossing.
      p('M-69 -15Q-3 -108 64 -23L68 5 47 8Q4 -44 -43 10L-66 6Z',rock,ink,2.5);
      p('M-67 -13Q0 -106 66 -17L69 -4Q6 -76 -68 2Z',edge);
      p('M-68 9Q0 -80 69 4L63 9 48 10Q0 -55 -48 13Z',stone,ink,2);
    });
    rig.part(0.49, 'fold', ()=>{
      for(let i=-5;i<=5;i++){
        const x=i*11.2, y=-32+.009*x*x;
        line(rock,1.4,x,y+4,x*.94,y+10);
        line(stone,1.5,x,y-15,x,y-5);
        if(i%2===0||Math.abs(i)===5){
          p('M'+(x-3)+' '+y+'v-20h6v20Z',cinnabar);
          gem(x,y-20,.98,gold);
        }
      }
    });
    rig.live(.74,'raise',()=>{
      for(let j=0;j<2;j++){
        const u=(rig.t*.16+j*.5)%1,x=120*u-60;
        const y=-53+.01*x*x+1.4*sin(12*PI*u);
        put(x,y,Math.min(1,10*u,10*(1-u)),()=>{
          p('M-6 2Q-5 -14 0 -14Q5 -15 6 0L0 -3Z',cold);
          rim(0,-13,5,6,bone);
          oval(2,-13,1,2,coal);
          line(gleam,1.6,2,-7,10,-13,10,-9);
          rim(10,-6,3.5,4,cinnabar,gold,1);
        });
      }
    });
    rig.part(0.69, 'drop', ()=>{
      path('M-59 -16Q1 -89 59 -16',null,ink,6);
      path('M-59 -17Q1 -90 59 -17',null,cinnabar,3.8);
      path('M-59 -18Q1 -91 59 -18',null,gold,1.2);
      path('M-65 0Q0 -78 65 0',null,ink,5);
      path('M-65 -1Q0 -79 65 -1',null,T.col,3);
    });
    rig.part(0.83, 'swing', ()=>{
      for(const x of [-28,0,28]){
        put(x,-31+.008*x*x,.9,()=>{
          p('M-9 -6H9V10L0 6 -9 11Z',T.col);gem(0,0,.89,wine);
        });
      }
      for(const x of [-61,61]){
        p('M'+(x-6)+' -13h12v21h-12Z',rock);
        rim(x,-14,8,3,gold);
      }
    }, {cy:-28,a:.07*rig.wave});
  }
  function banner(x,y,s,T,tilt,pale) {
    put(x,y,s,()=>{
      line(ink,6,0,2,0,-108);line(ochre,3,0,2,0,-108);
      gem(0,-111,1.55,gold);
      line(ink,6,-24,-95,24,-95);line(gold,2,-24,-96,24,-96);
      line(ink,1.7,-21,-95,0,-107,21,-95);
      p('M-17 -91L16 -91Q13 -48 21 -33L12 -37 8 -20 3 -28 -3 -15 -9 -35 -14 -28 -20 -37Q-14 -67 -17 -91Z',pale?bone:coal,ink,2);
      f('M-13 -82H13L12 -54 16 -41 6 -47 1 -33 -7 -46 -15 -41 -11 -59Z',T.col);
      f('M0 -82H13L12 -54 16 -41 7 -48 1 -36Z',T.mid);
      line(cinnabar,4,-17,-87,16,-87);
      p('M-12 -74L-5 -72 0 -79 5 -72 12 -74 8 -62 11 -59 6 -57 5 -51 0 -47 -5 -51 -6 -57 -11 -59 -8 -63Z',pale?ink:bone);
      const c=pale?bone:ink;
      f('M-8 -68L-1 -64 -4 -62 -7 -63Z M8 -68L1 -64 4 -62 7 -63Z',c);
      line(cinnabar,2,-3,-56,0,-59,3,-56,0,-52);
      for(const i of [-1,1]){
        line(gold,1.1,23*i,-94,23*i,-56);
        gem(23*i,-57,.74,cinnabar);talisman(22*i,-53,.86,-.12*i);
      }
      p('M-8 -9L-4 -14 4 -14 8 -9 12 1 0 5 -11 1Z',stone);
    },tilt);
  }
  function banners(T,rig) {
    rig.part(0, 'bed', ()=>{
      dais(69,0,1.07);
    });
    rig.part(0.39, 'swing', ()=>{
      for(const i of [-1,1])banner(i*31,-11,.8,T,i*.27,true);
    }, {a:rig.wave*.09});
    rig.part(0.18, 'fold', ()=>{
      p('M-42 0L-21 -12 13 -14 40 -3 37 7 0 15 -35 7Z',rock);
    });
    rig.part(0.62, 'swing', ()=>{
      banner(0,0,1,T,-.04);
    }, {a:-.12*rig.wave});
    rig.part(0.76, 'raise', ()=>{
      stairs(0,22,.77);
      for(const i of [-1,1]){
        rim(41*i,4,9,4,coal);rim(41*i,2,10,3,ochre);
        path('M0 -41Q'+i*30+' -14 '+i*57+' -24',null,ink,1.6);
        for(let j=1;j<4;j++)talisman(i*j*13,-32+5.3*j-j*j*.59,.92,i*.28);
      }
    });
  }
  function bronze(T,rig) {
    rig.part(0, 'bed', ()=>{
      dais(48,0,.8);
    });
    rig.part(0.19, 'raise', ()=>{
      p('M-36 4L-30 -9 -21 -14 -17 -40 14 -40 22 -15 32 -8 36 3 0 12Z',rock,ink,2);
      f('M-31 2L-26 -8 -17 -11 -14 -39 0 -35 -6 6Z',stone);
      p('M-15 -36H16L11 -12 0 5 -13 -14Z',T.col);
      gem(0,-16,1.4,gold);
    });
    rig.part(0.34, 'grow', ()=>{
      mirror(()=>{
        p('M8 -14L25 -40 31 -72 48 -77 41 -64 48 -67Q44 -30 8 -14Z',ochre);
        f('M28 -29L42 -62 38 -55 44 -67 43 -51Z',gold);
        talisman(30,-29,.92,-.28);
        gem(33,-8,1.1,T.col);
      });
    });
    rig.part(0.54, 'fold', ()=>{
      rim(0,-69,41,44,ochre,ink,2.6);
      rim(-1,-70,38,41,gold,wine,1.3);
      rim(0,-69,32,35,fade(-22,-93,21,-41,ink,violet,'#7ffff1',cold,coal),ink,2);
    });
    rig.part(0.69, 'lock', ()=>{
      for(let i=0;i<16;i++){
        const a=i*PI/8;
        if(i%2)rim(36*cos(a),-69+39*sin(a),2.7,2.7,gleam,ochre,.85);
        else gem(36*cos(a),-69+39*sin(a),1.17,T.col);
      }
    }, {cy:-69,a:rig.t*.41});
    rig.part(0.73, 'drop', ()=>{
      p('M-16 -105Q-3 -110 0 -123Q3 -110 16 -105L0 -98Z',ochre);
      gem(0,-110,1.46,T.col);
    });
    rig.part(0.81, 'fold', ()=>{
      f('M-29 -65Q-33 -84 -17 -96L-2 -101 -25 -65Z M-16 -47L5 -93 20 -95 -9 -43Z','#ffffff43');
      p('M-20 -83Q0 -71 18 -87L14 -73 20 -61 11 -64 7 -50 1 -57 -5 -48 -9 -61 -21 -57 -14 -72Z','#2b2457da',cold,1);
      eye(0,-70,1.41);
      line(mint,1,24,-85,15,-73,21,-65,12,-59,18,-46);
    }, {cy:-69,x:rig.wave*5,sx:1-.45*rig.strike});
  }
  function well(T,rig) {
    rig.part(0, 'bed', ()=>{
      dais(71,-1,1.16);
    });
    rig.part(0.34, 'raise', ()=>{
      for(const i of [-1,1]){
        pillar(i*45,-18,.96,T);
        p('M'+(i*45-10)+' -72v-6h20v6Z',rock);
        rim(i*45,-78,12,3,gold);
      }
    });
    rig.part(0.15, 'hoist', ()=>{
      rim(0,-17,56,28,rock,ink,2);
      p('M-56 -35L-40 -23H40L56 -35V-12L36 4 2 14 -39 4 -56 -11Z',rock,ink,2);
      f('M-55 -32L-36 -21 1 -17 1 12 -36 4 -55 -12Z',stone);
    });
    rig.part(0.48, 'fan', ()=>{
      for(const x of [-42,-22,0,22,42]){
        put(x,-11-Math.abs(x)*.2,1,()=>{
          p('M-8 -6H8L7 14 0 21 -8 13Z',T.col);gem(0,6,1.12,wine);
        });
      }
    }, {cy:-18});
    rig.part(0.59, 'drop', ()=>{
      rim(0,-36,58,26,stone,ink,2);
      rim(0,-36,51,22,edge,rock,1.4);
      rim(0,-36,44,18,fade(0,-54,0,-16,ink,cold,violet),ink,2);
    });
    rig.live(0.76, 'lock', ()=>{
      for(let i=0;i<16;i++){
        const a=i*PI/8+rig.t*.63;
        line(coal,1.6,44*cos(a),-36+19*sin(a),57*cos(a),-36+25*sin(a));
        if(i%2===0)rim(50*cos(a),-36+22*sin(a),2.9,1.65,gleam,ochre,.8);
      }
    }, {cy:-36});
    rig.part(0.24, 'hoist', ()=>{
      stairs(0,26,.75);
    });
  }
  function souls(t,rig) {
    glow(0,-56,46,'#69ffc451');
    at(0,-35,1,.38,()=>{
      put(0,0,1,()=>{
        path('M-38 -2C-37 -56 47 -37 32 8C22 42 -32 32 -23 -5C-17 -28 18 -22 16 1Q14 15 -2 8Q-10 4 -3 -1',null,jade,4);
        oval(0,0,6,6,ink);
      },t*1.95);
      // Counter-rotating stone leaves draw back from the throat of the well.
      for(let i=0;i<8;i++){
        const v=rig.engage(.09*(i%4)),radius=16+v*(17+3*sin(t*2));
        put(0,0,1,()=>put(0,-radius,1,()=>{
          p('M-12 -7H11L6 6L-3 11L-10 5Z',stone,ink,1.4);
          gem(0,0,1.18,i%2?gold:jade);
        },v*.41),i*PI/4-t*.49);
      }
    });
    for(let i=0;i<4;i++){
      const a=t*1.36+i*PI*.5;
      const u=(t*.28+i*.25)%1, s=.55+.58*sin(PI*u);
      put(25*sin(a),-34-u*80,s,()=>{
        Art.brush.ctx.globalAlpha*=Math.min(1,10*u,10*(1-u));
        p('M0 -9C10 -11 12 -2 8 5Q4 10 10 16Q1 11 -6 9C-15 4 -11 -9 0 -9Z',mint,cold,1.3);
        f('M-7 2Q-3 8 4 5L7 13 -4 9Z',jade);
        for(const x of [-4,3])oval(x,-1,1.5,2.7,ink);
        oval(0,4,1.6,2.5,cold);
      },.23*cos(a));
    }
  }
  function playhouse(T,rig) {
    rig.part(0, 'bed', ()=>{
      dais(71,-1,1.09);stairs(0,28,1.03);
    });
    rig.part(0.16, 'raise', ()=>{
      p('M-51 -5V-70L48 -74L54 -6L0 11Z',wine,ink,2.35);
      p('M-44 -8V-63H44V-8L0 3Z',fade(0,-56,0,0,ink,coal,violet),ink,1.8);
    });
    rig.wings(0.32,i=>{
      p('M0 -65Q11 -38 31 -32L20 -13L27 -14L22 -6L45 -7V-66Z',
        fade(11,-40,41,-42,wine,cinnabar,scarlet,wine),ink,1.8);
      path('M5 -63Q18 -38 33 -35M17 -61L35 -38M36 -29L32 -8',null,wine,1.65);
      p('M24 -37L44 -33L44 -28L28 -31Z',gold);
      pillar(50,-3,1.18,T);
      p('M18 -6L37 -18L52 -7L47 -2L16 3Z',rock,ink,1.5);
      // Lacquered proscenium ends in long ivory ribs.
      p('M29 -70Q56 -78 68 -103Q76 -80 56 -58L42 -52Z',ash,ink,2.4);
      f('M38 -71Q60 -79 67 -98Q64 -81 49 -69Z',paper);
      line(gold,2,54,-79,62,-70);
      line(ochre,2,59,-67,62,-44);
      line(ink,4,17,-74,9,-55);line(gold,1.6,17,-74,9,-55);
    });
    rig.part(0.44, 'hoist', ()=>{
      p('M-58 -12L0 -4L58 -12L59 -2L4 8L-59 -2Z',cinnabar,ink,2);
      line(gold,1.9,-57,-10,1,-2,57,-10);
      for(let i=-2;i<=2;i++)gem(i*20,1-Math.abs(i)*3,1.04,T.col);
    });
    rig.part(0.57, 'drop', ()=>{
      roof(0,-73,1.12,T);
    });
    rig.part(0.71, 'lock', ()=>{
      put(0,-86,1.32,()=>{
        mirror(()=>{
          p('M0 -7L12 -7L21 -21L24 -11L17 4L7 8L2 5Z',T.mid,ink,1.5);
          gem(19,-10,.82,gold);
        });
        p('M0 -19Q-13 -19 -13 -7L-15 -2L-12 5L-8 6L-7 12H7L9 6L13 4L15 -2L13 -7Q13 -19 0 -19Z',
          fade(-11,-16,7,8,ash,paper,bone),ink,2);
        mirror(()=>{
          rim(6,-2,4.5,5,ink,ink,.85);
          oval(6,-1,1.7,2.4,jade);
          line(ochre,1.5,3,8,3,11);
        });
        f('M0 1L3 5H-3Z',ink);
        gem(0,-12,.99,cinnabar);
      });
    }, {cy:-86,a:.116*rig.wave,y:rig.wave*3});
  }
  function tableau(t,T,rig) {
    for (const i of [-1,1]) {
      const y=-29+sin(3*t+i*2)*4,x=i*13;
      line(gleam,.93,i*7,-62,x,y);
      line(gleam,.93,i*24,-63,x+6,y-3);
      put(x,y,.94,()=>{
        p('M-6 3L-10 16L-2 13L9 17L6 4Z',i>0?T.col:cinnabar);
        operaMask(i>0);
      },.27*sin(3*t+i));
    }
    mirror(i=>{
      const pull=rig.engage(.14+.06*i),fold=1-pull*(.76+.069*cos(t*3+i));
      at(43,-63,fold,1,()=>{
        p('M-44 0H0V52L-11 49L-23 54L-33 51L-44 55Z',
          fade(-44,0,0,0,wine,scarlet,wine,cinnabar,wine),ink,1.7);
        line(gold,1.8,-43,51,-33,47,-23,50,-11,45,-1,48);
        path('M-36 2L-31 42M-18 2L-14 40',null,wine,2.3);
      });
      put(43-38*fold,-20,.78,()=>{
        line(gold,2,0,0,0,9);gem(0,10,1.05,gleam);
      },pull*.27*sin(t*3+i));
    });
  }
  function landing(T,rig) {
    rig.part(0, 'bed', ()=>{
      dais(71,0,1.14);
      rim(0,0,66,23,fade(-4,-23,1,19,ink,cold,violet,coal),ink,2);
      for(let j=0;j<7;j++)path('M-45 '+(j*3-12)+'q14 5 33 1t32 1t27 -3',null,'#7de4e296',1.3);
    });
    rig.part(0.26, 'grow', ()=>{
      // A bent willow overhangs a crooked pier.
      p('M-49 -8L-36 -41L-42 -56L-31 -71L-49 -87L-55 -95L-34 -81L-19 -78L-35 -106L-10 -88L6 -89L26 -106L23 -96L47 -105L34 -88L38 -81L22 -83L4 -70L-15 -64L-25 -54L-21 -32L-27 -14L-14 -8Z',
        fade(-45,-70,12,-64,violet,coal,ink),ink,2.5);
      line(stone,2.7,-43,-11,-32,-38,-36,-54,-27,-63,-18,-68,-4,-73);
      line(violet,2.3,-23,-70,-25,-79,-32,-91);
    });
    rig.part(0.55, 'fan', ()=>{
      for(let n=0;n<5;n++){
        const x=-48+21*n,y=-85-6*sin(4*n);
        put(x,y,1,()=>{
          p('M-14 -5L-16 -14L-6 -11L4 -19L6 -15L19 -18L14 -8L18 -4L10 -3Q16 15 6 28L5 1L0 8L-8 -3L-9 13L-13 -2Z',coal,ink,1.8);
          f('M-13 -10L-6 -8L2 -16L5 -11L13 -14L8 -7L9 -3L5 -6L1 -2L-3 -6L-10 -6Z',cold);
          line(jade,1.2,-9,-10,-6,-8,3,-14,5,-11);
        });
      }
    }, {cx:-33,cy:-72,a:rig.wave*.095});
    rig.part(0.43, 'swing', ()=>{
      line(ink,6,-23,-78,43,-92);line(ochre,2.3,-23,-78,43,-92);
      for(let i=0;i<3;i++){
        const x=3+i*19;
        line(gold,1.3,x,-83-i*4,x,-50-(i%2)*11);
        if(i>0)talisman(x+9,-85,.86,.2);
      }
    }, {cx:-22,cy:-78});
    rig.part(0.15, 'east', ()=>{
      p('M-59 -13L-19 -24L36 -12L35 -6L11 2L-23 -4L-29 5L-61 -4Z',wine,ink,2.1);
      for(let n=0;n<6;n++){
        put(29-n*11,-14-1.8*n,1,()=>{
          p('M-6 -3L6 0L-14 11L-25 9Z',ochre,ink,1.58);
          line(gold,1,-5,-1,3,.5);
        });
      }
    });
    rig.part(0.32, 'raise', ()=>{
      for(const [x,y] of [[-56,-5],[-16,-15],[25,-10]]){
        line(ink,9,x,y,x,y-29);line(ochre,5,x,y,x,y-28);
        line(T.col,9,x,y-17,x,y-22);
        p('M'+(x-8)+' '+(y-26)+'l8 -9l8 9l-8 3Z',T.mid);gem(x,y-30,.84,gold);
      }
    });
    rig.part(0.6, 'fold', ()=>{
      path('M-56 -27Q-29 -9 -16 -36Q5 -8 25 -30',null,ink,3);
      path('M-56 -28Q-29 -10 -16 -37Q5 -9 25 -31',null,T.col,1.67);
    });
    rig.part(0.72, 'fan', ()=>{
      p('M-23 -69L-5 -64L-10 -33L-17 -39L-28 -30Z',T.col,ink,1.9);
      talisman(-16,-63,1.39,.17);
    }, {cy:-69,a:rig.wave*.14});
  }
  function moored(t,T,rig) {
    const bob=sin(2.65*t);
    for(let i=0;i<3;i++){
      const x=3+i*19,y=-47-(i%2)*11+24*(1-rig.engage(.1+i*.17))+3*sin(t*2+i);
      line(ink,2,x,-79,x,y);line(gold,.9,x,-79,x,y);
      lantern(x,y,1.06,t+i,i===1);
    }
    const x=10+16*sin(t*.89)-32*(1-rig.open),y=15+bob*3;
    line(ink,3,-16,-22,x-24,y-11,x-21,y-8);
    line(ochre,1.5,-16,-22,x-24,y-11,x-21,y-8);
    put(x,y,1.34,()=>{
      p('M-17 -10Q-19 -32 4 -29Q17 -26 14 -9Z',coal);
      p('M-16 -12Q-16 -27 -5 -27Q4 -27 3 -12Z',ink);
      for(let i=0;i<3;i++)path('M'+(4+i*4)+' -11q2 -11 -6 -17',null,ochre,1.32);
      fire(-6,-14,.7,t);
      skiff(T);
      line(mint,1.2,-27,-3,-12,1,0,1);
    },-.09+.03*bob);
  }
  function parcel(T){
    p('M-13 -7L-2 -11L13 -8L12 7L0 11L-13 8Z',ash,ink,1.7);
    p('M-13 -7L-2 -11L13 -8L0 -4L-13 -7L0 -4V11L-13 8Z',bone,ink,1);
    line(cinnabar,2.3,-7,-9,6,-6,6,8);
    line(T.mid,2,-5,9,-5,-5,5,-9);line(cinnabar,2,-12,-1,0,3,12,-1);
    rim(-5,1,3.1,3.1,cinnabar,wine,.75);gem(-5,1,.41,gold);
  }
  function countingHouse(T,rig){
    rig.part(0, 'bed', ()=>{
      dais(66,2,1.02);
    });
    rig.part(0.18, 'fold', ()=>{
      // A small postal counter under a suspended canopy, its urn bound in red cord.
      mirror(()=>{
        pillar(45,-7,1.14,T);
        p('M41 -64L49 -67L51 -88L46 -94L41 -92Z',wine);
        line(gold,1.6,44,-89,44,-65);
        line(ink,3,41,-81,59,-76,59,-51);
        gem(59,-74,1.18,T.col);
        p('M38 -82L50 -88L51 -70L40 -68Z',T.col);
      });
    });
    rig.part(0.54, 'fan', ()=>{
      path('M-47 -88Q1 -66 48 -88',null,ink,6);
      path('M-47 -88Q1 -66 48 -88',null,ochre,3);
      for(let i=-3;i<=3;i++)talisman(12*i,-77-i*i*.7,.75,.1*i);
    }, {cy:-85});
    rig.part(0.31, 'raise', ()=>{
      p('M-19 -59Q-15 -53 -25 -46Q-46 -24 -22 3Q0 17 22 3Q46 -24 25 -46Q15 -53 19 -59Z',
        fade(-31,-44,29,-19,coal,violet,lilac,violet,ink),ink,2.7);
      rim(0,-58,24,9,stone,ink,1.8);rim(0,-60,20,6,cold,ink,1.4);
      rim(0,-60,17,4,jade);
      mirror(()=>{
        p('M0 -41L18 -55L24 -47L6 -36L26 -24L23 -9L1 -32Z',cinnabar,wine,1.6);
        p('M3 -42L18 -48L19 -39L13 -35L3 -36Z',scarlet,ink,1.2);
        gem(25,-23,1.01,T.col);
      });
    });
    rig.part(0.63, 'drop', ()=>{
      rim(0,-40,7,6,cinnabar,ink,1.23);gem(0,-40,.9,gold);
      p('M-11 -33L0 -35L11 -32L8 -10L1 -5L-11 -10Z',T.col,ink,1.5);
      talisman(-1,-32,1.35,-.09);
    });
    rig.part(0.44, 'hoist', ()=>{
      p('M-58 -13Q0 0 58 -13V3L0 14L-58 3Z',wine,ink,1.7);
      line(gold,2.3,-57,-10,0,-2,57,-10);
      mirror(()=>{
        put(51,-17,.93,()=>parcel(T));put(35,-7,.98,()=>parcel(T));
        put(43,-32,.78,()=>parcel(T),.13);
        put(51,4,.75,()=>parcel(T));put(25,8,.72,()=>parcel(T));
      });
    });
    rig.part(0.78, 'lock', ()=>{
      rim(0,3,13,13,gold,ink,2);
      rim(0,3,10,10,null,ochre,1.4);
      p('M-4 -1H4V7H-4Z',T.mid,ink,1);
      line(gleam,1.6,-9,0,-6,-4,0,-7);
    }, {cy:3,a:rig.wave*.67});
  }
  function dispatch(t,T){
    glow(0,-64,26,'#47ffcd65');
    const u=(t*.47)%1;
    put(-24+23*u+sin(u*7)*6,-79-11*sin(PI*u)+23*u,.85,()=>{
      Art.brush.ctx.globalAlpha*=Math.min(1,10*u,9*(1-u));
      p('M-12 -6H12V6H-12Z',paper,ink,1.3);
      line(ochre,1.3,-11,-5,0,3,11,-5);rim(0,1,3,3,cinnabar,wine,1);
      glint(-7,-6,3.1,T.hi);
    },.75*u-.45);
  }
  const buildings={base:gate,house:shop,barracks:tomb,temple:bridge,roost:banners,tower:bronze,relic:well,forge:playhouse,shrine:landing,depot:countingHouse};
  function building(e,t,T,rig) {
    buildings[e.type](T,rig);
    rig.live(.84,'drop',()=>{
      for(const i of [-1,1]){
        const u=t+i;
        switch(e.type){
          case 'base':
            lantern(i*81,-38,1.07,u,true);fire(i*56,0,1.18,u);
            glow(i*17,-73,10+2*sin(t*4),'#58ffdf77');break;
          case 'house': lantern(i*42,-29,.86,u,true);break;
          case 'barracks': fire(i*42,5,1.06,u);fire(i*18,-32,.61,u);break;
          case 'temple': fire(i*61,-16,.85,u);lantern(i*42,-80,.79,u,true);break;
          case 'roost': fire(i*41,0,1.11,u);lantern(i*24,-84,.7,u,true);break;
          case 'tower': fire(i*39,-61,.66,u);break;
          case 'relic': fire(i*45,-78,1.07,u);break;
          case 'forge': lantern(i*62,-42,1.12,u,true);fire(i*41,-6,.78,u);break;
          case 'shrine': fire(i*42,i>0?-33:-20,.65,u);break;
          case 'depot': lantern(i*59,-54,.97,u,i<0);break;
        }
      }
      if(e.type==='relic')souls(t,rig);
      if(e.type==='forge')tableau(t,T,rig);
      if(e.type==='shrine')moored(t,T,rig);
      if(e.type==='depot')dispatch(t,T);
      if(e.type==='tower')glint(-10+12*sin(t*1.76),-85+3*sin(t),4+sin(t*5),mint);
    });
    if(rig.p===1&&(e.type==='base'||e.type==='barracks')){
      for(let i=0;i<6;i++){
        const u=(t*.52+i/6)%1;
        oval(sin(i*7.56+u*1.5)*13,-u*31,1.6*(1-u),3*(1-u),mint);
      }
    }
  }
  Art.register(3,{unit,building});
})();
