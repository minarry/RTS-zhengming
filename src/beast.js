// 山海荒岭 · The beasts wear a clan seal and a collar in their commander's colour.
(() => {
  'use strict';
  const {path:P, line:L, oval:O, at:A, mirror:M, fade, glow, glint, sprite} = Art.brush;
  let team, key;
  const ink='#221e2b', shade='#45232e', shell='#f6dfa1', bone='#fff6cf', sand='#c08b52',
    gold='#ffbf50', sun='#fff19b', vermilion='#ef4930', rust='#ad3427', rock='#4c3940';
  function fang() {
    P('M-6 0Q-2 4 6 1C8 -10 6 -20 0 -29Q0 -14 -6 0Z',shell,ink,1.4);
    P('M0 -27Q6 -14 6 0L1 1Q4 -9 0 -27Z',sand,null);
    P('M0 -25Q2 -12 -1 -6L-4 -4Z',bone,null);
    L('#a26341',1.1,-4,-3,2,-4,5,-6);
  }
  function seal(x,y,s=1) {
    A(x,y,s,s,()=>{
      P('M-9 -4L0 -10L9 -4L7 5L0 11L-7 5Z',gold,ink,1.5);
      P('M-6 -3L0 -7L6 -3L5 3L0 8L-5 3Z',team.mid,shade,1.2);
      P('M-5 -3L0 -6L5 -3L0 0L0 6L-4 2Z',team.col,null);
      L(team.hi,1.6,-4,-2,0,-5,3,-3);
    });
  }
  function spark() {
    P('M-3 3Q-9 1 -7 -8L-4 -6Q0 -10 -3 -20Q5 -16 4 -7L7 -12C11 -1 5 5 -3 3Z','#f04b24','#7c2630',1.1);
    P('M-1 3Q-6 0 -3 -6L-2 -3Q1 -6 1 -13Q9 -2 -1 3Z','#ffb52b',null);
    P('M0 3Q-3 1 1 -5Q4 0 0 3Z','#fffdab',null);
  }
  function eyes(x,y,a=0,s=1) {
    A(x,y,s,s,()=>{
      P('M-5 -4Q-2 -2 6 -2L3 2L-2 3Z',ink,ink,.9);
      P('M-2 -1L4 -1L1 2L-1 1Z',sun,null);
      O(1,-.25,.65,1.2,rust);
    },a);
  }

  function cache(part,w,h,b,fn) { sprite('beast:'+key+':'+part,w,h,b,fn,2.5); }
  function feet(step,front,fur,dx=11,dy=-11,s=1) {
    for (const dir of [-1,1]) {
      const swing = step*dir*(front ? 1 : -1);
      A(dir*dx+(front ? -2:3),dy-(front ? 0:3),s,s,()=>{
        P('M-5 -5Q-7 1 -3 6L-2 12L6 12Q8 9 3 7L5 -4Z',front ? fur:shade,ink,1.8);
        if(front){
          L(gold,2,-3,5,3,5);
          P('M1 12L2 9L4 12L5 10L7 12Z',bone,ink,.75);
        }
      },-.46*swing);
    }
  }
  function worker({step,work,bob}) {
    feet(step,false,sand,8,-9,.8);
    A(-8,-13,1.12,1,()=>{
      P('M5 -11Q-12 -11 -16 6L-12 4L-15 9Q-6 9 4 1Z','#8a432b',ink,1.6);
      L(sand,2,-12,0,-8,3,-4,2,-8,-5);
    },bob*.18+work*.5+.16);
    feet(step,true,'#d58b4e',8,-9,.8);
    cache('shell',22,48,4,()=>{
      O(-2,-17,15,12,'#763524',ink,2);
      for(let row=0;row<3;row++) for(let j=0;j<4;j++) {
        A(7-j*5.8-row*1.5,-25+row*5+(j-1)**2,1,.89,()=>{
          P('M-4 0L-2 -4L4 -2L3 2L-5 4Z',row===2?'#a24726':'#ce7532',shade,1);
          L('#ffbd61',1.25,-4,0,-2,-3,2,-2);
        });
      }
      P('M-14 -27L-17 -36L-12 -34L-8 -41L-4 -35L1 -39L4 -31L1 -25Z',gold,ink,1.6);
      P('M-13 -34L-8 -39L-9 -32L0 -37L-3 -30Z',sun,null);
      P('M-17 -31L3 -35L5 -23L-3 -18L-13 -21Z',team.mid,ink,1.7);
      P('M-16 -29L2 -32L-2 -21L-12 -23Z',team.col,null);
      L(shell,1.8,-16,-30,2,-33);
      L(shade,1.7,-10,-31,-7,-22,3,-27);
      O(-6,-23,2,2,gold,shade);
    });
    A(6,-17+work*3,1,1,()=>{
      P('M-4 4L-3 -5Q3 -11 9 -6L16 2L14 6L6 5L0 8Z','#e0a567',ink,1.8);
      P('M-1 5Q6 1 14 3L13 6L2 6Z',shell,null);
      O(-1,-5,3,3,sand,shade,1.3);
      O(7,-2,2.1,2.2,ink);
      O(7.5,-3,.8,.8,bone);
      O(15,3,2,2,ink);
    },work*.7-bob*.08);
  }
  function melee({step,bob,swing}) {
    feet(step,false,shade,12,-14,1.12);
    A(-11,-19,1,1,()=>{
      P('M3 -1C-13 3 -4 -18 -14 -17L-11 -24Q-19 -29 -12 -37C-10 -31 -4 -33 -2 -28L1 -31Q4 -20 -5 -17L-4 -9Q-4 -5 4 -6Z',vermilion,ink,1.7);
      P('M-11 -32Q-5 -26 -6 -21L-3 -24L-6 -17Q-13 -21 -11 -32Z',gold,null);
    },bob*.18+step*.14);
    O(-4,-19,16,10,'#df7131',ink,2);
    feet(step,true,'#ee8a3b',12,-13,1.04);
    cache('coat',26,38,3,()=>{
      P('M-20 -15Q-22 -26 -9 -30L10 -32L6 -12Q-5 -9 -13 -14L-17 -9Z','#fc9e3a',ink,1.9);
      P('M-4 -10L-11 -14L2 -14L11 -24L8 -12Q4 -6 -4 -10Z',shell,null);
      P('M-16 -26L-11 -19L-12 -28L-6 -22L-8 -30L0 -26L-5 -29L-11 -30Z',ink,null);
      P('M-10 -31L4 -34L10 -19L-6 -11L-12 -17L-6 -20Z',team.mid,ink,1.6);
      P('M-8 -30L2 -32L4 -20L-6 -15L-4 -22Z',team.col,null);
      L(gold,1.5,-10,-18,-5,-13,6,-19);
    });
    A(12+swing*4,-26-swing*5,1,1,()=>cache('head',23,34,19,()=>{
      P('M-5 -9L-13 -16L-12 -6L-19 -5L-12 -1L-18 6L-12 5L-14 14L-7 10L-4 17L5 7L12 10L8 -5Z',shell,ink,1.7);
      P('M-2 -8L-10 -11L-7 -4L-13 -3L-6 0L-12 8L-3 6Z',bone,null);
      P('M-5 -5L-10 -15L-2 -11L0 -9Q9 -13 12 -3L17 0L15 6L8 7L6 11L-2 8L-7 2L-4 1Z','#f59a32',ink,1.7);
      A(6,-8,.8,.8,fang,.53);
      P('M-6 -5L2 -2L-2 -8L3 -6L1 -10L-4 -8Z M-6 1L2 1L-4 4Z',ink,null);
      P('M0 5L6 2L15 2L13 6L8 7L5 12L4 6Z',bone,ink,1);
      P('M5 5L9 5L6 14Z M11 5L14 4L13 10Z',bone,ink,.75);
      eyes(5,-2,.17,.95);
      O(15,1,2.5,1.6,ink);
      seal(-7,9,.54);
    }),-.34*swing);
  }
  function ranged({step,bob,swing}) {
    feet(step,false,shade,10,-10,.86);
    A(-5,-18,1,1,()=>cache('quills',29,42,14,()=>{
      for(let i=0;i<7;i++){
        A(i*2-5,2,.86+.07*i,.86+.06*i,()=>{
          P('M-4 0L-1 -31L4 -8L4 0Z',rock,ink,1.5);
          P('M-1 -30L2 -16L-3 -14Z',i%2?gold:bone,null);
          L(vermilion,2,-3,-11,2,-13);
          L('#a07658',1,-3,-5,-2,-10);
        },-1.11+i*.265);
      }
    }),swing*.38+bob*.04);
    O(-2,-16,19,13,rock,ink,2);
    feet(step,true,'#7d4634',10,-10,.86);
    cache('pelt',30,38,2,()=>{
      P('M-18 -25L-10 -32L6 -31L10 -13L-4 -6L-18 -11L-15 -15L-23 -18Z',team.mid,ink,1.8);
      P('M-17 -24L-9 -30L3 -29L2 -22L-10 -14L-15 -16L-11 -20Z',team.col,null);
      L(gold,2,-14,-11,-5,-8,4,-14);
      seal(-7,-21,.62);
      P('M4 -9L1 -16L-4 -19L3 -21L-2 -30L9 -28Q15 -28 19 -19L27 -15L26 -9L19 -7L11 -8Z','#985330',ink,1.9);
      P('M9 -26L5 -33L14 -28L13 -20L7 -15L5 -23Z',rock,ink,1.3);
      eyes(15,-18,-.26,.86);
      O(25,-13,3,2.6,ink);
      L(sand,1.1,25,-14,23,-14);
      P('M15 -9L20 -12L24 -21Q25 -10 18 -7Z',bone,ink,1.1);
    });
  }

  function heavy({bob,step,swing}) {
    A(0,-18,1,1,()=>{
      P('M-10 -7L-8 4L-11 16L-6 19L11 19L7 4L10 -7Z','#6e504b',ink,2.4);
      P('M-9 11L8 11L11 19H0L-2 14L-4 19L-11 18Z','#372632',ink,1.4);
      L(gold,3,-9,8,8,8);
    },step*.28);
    A(1+swing*4,-31+bob,1,1,()=>{
      cache('thunder',42,40,27,()=>{
        O(-8,0,23,18,'#613637',ink,2.3);
        P('M-25 -9L-35 -11L-29 -16L-34 -23L-25 -21L-26 -30L-15 -28L-11 -35L-4 -32L7 -34L17 -19L15 13L-5 21L-27 13L-22 10L-37 9L-31 3L-39 3Z','#243042',ink,2);
        P('M-34 -21L-20 -17L-25 -27L-16 -21L-10 -32L-4 -18L-17 -6Z','#48657a',null);
        P('M-27 -8L-17 -15L-9 -9L-11 13L-23 15L-31 7Z',team.mid,ink,2);
        P('M-26 -7L-17 -12L-11 -7L-15 5L-23 11L-28 6Z',team.col,null);
        L(gold,1.8,-29,8,-22,14,-11,10);
        P('M-18 -9L-24 0L-19 0L-21 8L-13 -3L-19 -3Z',sun,shade,1.1);
      });
      A(9,-3,1,1,()=>cache('bull',34,38,26,()=>{
        M(()=>{
          P('M12 -5Q26 -10 27 -30Q38 2 15 6Z',shell,ink,2);
          P('M27 -27Q30 -3 14 -1L15 -6Q24 -8 27 -27Z',bone,null);
          L(sand,2,18,-7,23,-3,27,-4);
          P('M12 -1L23 -2L18 6L12 5Z',rust,ink,1.7);
        });
        P('M-15 -10L-5 -18L8 -18L17 -9L13 10L8 16H-3L-14 6Z','#824533',ink,2.2);
        P('M-17 -7L-23 -17L-13 -15L-12 -24L-5 -21L3 -29L8 -20L16 -24L14 -16L21 -13L11 -5L4 -1L-1 5L-7 -5Z','#3a4557',ink,1.8);
        P('M-13 -13L-5 -17L3 -28L9 -19L15 -16L6 -10L0 0L-7 -9Z',team.mid,ink,1.35);
        P('M-6 -18L3 -26L0 -18L7 -18L-3 -7L-1 -14L-10 -13Z',team.hi,null);
        eyes(-8,0,.24); eyes(9,0,-.26,-1);
        O(2,11,13,8,'#c07860',ink,1.8);
        O(-5,9,3,2,ink); O(9,9,3,2,ink);
        P('M-4 10C-9 27 14 27 8 10',null,ink,5);
        P('M-4 10C-9 27 14 27 8 10',null,gold,2.8);
      }),.34*swing);
    });
  }
  function mage({step,bob,swing}) {
    const tail=()=>cache('tail',14,44,4,()=>{
      P('M-3 1C-8 -18 -18 -21 1 -41C-2 -19 14 -16 3 0Z','#d4c6e1','#493047',1.3);
      P('M-4 -3C-7 -20 -15 -20 0 -38Q-4 -23 4 -16L0 -19L1 -11L-5 -17Z','#fff5e5',null);
      P('M-9 -23Q-8 -31 0 -40Q-2 -30 2 -22L-4 -26L-7 -22L-6 -27Z',vermilion,null);
    });
    for(let i=0;i<9;i++) {
      const scale = 1.13 - Math.abs(i-5)*.102;
      A(-3,-13,.78,scale,tail,-1.34+i*.225+Math.sin(i+step+bob)*.058+swing*.16);
    }
    feet(step,true,'#ffffe9',6,-10,.84);
    A(8,-19+bob*1.6,.95,.95,()=>cache('fox',25,33,20,()=>{
      P('M-15 10L-9 1L-16 3L-8 -12H7L11 4L6 14L3 11L-2 17L-6 11Z',team.mid,ink,1.8);
      P('M-12 7L-6 0L-12 0L-4 -8L5 -3L6 6L1 12L-5 8Z',team.col,null);
      P('M-9 -7L-15 -22L-15 -29L-3 -21L5 -20L14 -29L13 -14L18 -10L14 -8L22 -6L7 -1L1 4L-7 -2L-18 -3L-11 -8Z',bone,ink,1.7);
      P('M-12 -24L-4 -18L-9 -14Z M8 -18L12 -25L11 -15Z M-11 -8L-3 -6L-6 -4Z M2 -18L5 -14L3 -11L0 -13Z',vermilion,null);
      P('M-3 -10L5 -8L2 -7Z M10 -9L13 -11L12 -8Z M7 -4L11 -4L8 -2Z',ink,ink,1);
      seal(-3,5,.49);
    }));
    for (const i of [-1,1]) {
      A(i*25+swing*5,-21+9*Math.sin(i*2+bob),.49,.62,spark);
    }
  }
  function flyer(t,{swing}) {
    const flap=Math.sin(t*7.5);
    const wing=()=>cache('feather',47,48,8,()=>{
      P('M3 2Q-10 5 -28 -10L-18 -10L-39 -19L-27 -20L-44 -31L-30 -29L-41 -42Q-15 -36 -6 -21L5 -4Z',rust,ink,1.7);
      P('M-40 -39Q-16 -33 -7 -20L-28 -29L-20 -29Z M-39 -29L-21 -24L-18 -19Z M-35 -18L-19 -16L-9 -9Z',gold,null);
      P('M-7 -4L-29 -22L-21 -20L-28 -31L-10 -24L2 -11Z',vermilion,null);
      P('M-12 -4L-24 -15L-14 -12L-21 -24Q-6 -20 4 -7L4 2Z',team.mid,ink,1.5);
      P('M-4 -3L-17 -14L-10 -11L-18 -21L-7 -17L2 -5Z',team.col,null);
      L(gold,1.5,-17,-23,-8,-20,3,-10);
    });
    A(0,-49+flap*3+swing*7,1,1,()=>{
      A(3,1,-.79,.84,wing,.1+flap*.62);
      cache('crane',55,40,34,()=>{
        L(ink,3,-4,5,-20,16,-34,17);
        L(gold,1.3,-4,5,-20,16,-34,17,-38,20);
        P('M-10 7Q-27 7 -42 27Q-38 16 -31 10L-49 14Q-37 -1 -15 -2Z',vermilion,ink,1.6);
        P('M-45 12L-29 3L-15 2Q-27 5 -39 22L-29 9Z',gold,null);
        P('M-22 1Q-19 -4 -3 -5C15 2 4 -24 25 -22L31 -17L29 -13Q21 -15 20 -6C18 17 -4 14 -22 1Z',vermilion,ink,1.9);
        P('M-12 5Q12 8 15 -8Q18 -19 29 -14C16 -13 26 23 -12 5Z',bone,null);
        P('M29 -18L49 -13L28 -13Z',gold,ink,1.4);
        P('M17 -12Q6 -16 4 -24L11 -21L4 -31L15 -26L13 -35L27 -23L32 -18L20 -18Z',vermilion,ink,1.5);
        L(gold,2,10,-26,21,-22,16,-28,26,-21);
        eyes(25,-17,-.31,.74);
        seal(10,2,.55);
      });
      A(-3,2,.89,.92,wing,-.12-flap*.76);
    },.24*swing);
  }

  function vanguard({step,bob,swing}) {
    const jade='#18865b', blue='#174345', venom='#c0fa48';
    A(-8,-10,1,1,()=>{
      P('M-14 -1Q-35 -4 -26 -24Q-21 -5 -8 -12Z',jade,ink,1.9);
      P('M-26 -22L-24 -14L-28 -13Z',venom,null);
    },step*.28);
    cache('coils',40,35,10,()=>{
      for(let i=0;i<3;i++){
        const y=-3-i*7,x=i%2?-5:2;
        O(x,y,32-i*4,8,blue,ink,1.9);
        O(x-2,y-2,28-i*4,5,jade);
        for(let j=-2;j<=2;j++) A(x+j*(10-i),y,.7,.7,()=>P('M-4 -7L0 -4L4 -7L1 1Z','#8bc455',null));
      }
    });
    A(2+step*3+swing*6,-37+swing*11,1,1,()=>cache('hood',39,33,25,()=>{
      P('M-7 20Q-9 12 -20 6Q-33 -5 -26 -23Q-15 -31 1 -24Q20 -31 26 -18Q33 -7 20 5L9 19Z',blue,ink,2.3);
      M(()=>{
        P('M3 -16L19 -24L24 -17L22 -1L8 11L13 -1Z',team.mid,ink,1.4);
        P('M16 -17L23 -15L19 0L12 6L16 -4L14 -5Z',team.col,null);
        P('M17 -14L22 -10L18 -6L15 -9Z',sun,shade,1);
      });
      P('M-5 -8H14L9 18L0 20L-7 15Z','#ecd589',ink,1.5);
      L(sand,1.5,-5,8,10,8,-4,13,8,14);
      P('M-8 -4L-15 -15L-8 -13L-12 -25L-2 -21L8 -28L10 -22L19 -25L17 -19L24 -12L22 -6L18 -5L19 3L5 7L-4 2Z',jade,ink,2);
      P('M-9 -20L-2 -17L7 -24L5 -17L15 -21L10 -13L-4 -12Z','#8acb47',null);
      P('M-3 -6L21 -8L16 1L6 4Z',shade,ink,1.3);
      P('M2 -6L8 -6L9 2Z M15 -7L20 -7L17 0Z',bone,ink,1);
      eyes(7,-12,0,1.16); O(19,-11,2,1.3,ink);
      L('#ff5761',1.8,11,0,23,3,30,1,23,3,27,6);
      O(8,3,1.6,2.6,venom);
      seal(-1,12,.61);
    }),.15*bob+swing*.25);
  }
  function sage({step,bob,swing}) {
    feet(step,false,shade,14,-15,1.25);
    const lava='#ff632c', ash='#312938';
    A(0,-32+bob,1,1,()=>{
      O(0,0,26,24,ash,ink,2.1);
      A(0,-20,1.27,.97+.09*bob,spark);
      for(const d of [1,-1]) A(d*22+step*3,-1-(d>0?swing*19:0),d,1,()=>cache('arm',19,27,42,()=>{
        P('M-16 -14L-11 -24L-1 -20L6 -23L11 -14L15 -5L10 7L17 18L15 30L11 36L-7 35L-11 29L-12 16L-9 9L-14 2Z',ash,ink,2);
        P('M-12 -15L-10 -21L-3 -16L5 -20L9 -13L-4 -14L-10 -4Z','#775055',null);
        P('M-9 -17L-2 -14L6 -15L1 -10L8 -1L1 -3L-2 -11L-9 -6L-4 -13Z',lava,null);
        P('M-11 6L12 1L14 12L-11 17Z',team.col,ink,1.8);
        L(gold,2,-10,15,13,10);
        L(lava,2,-8,23,-3,19,11,21,13,27);
        L(gold,1.4,-6,22,-3,19,7,21);
        L(gold,1.2,-5,-9,-1,-13,5,-14);
        for(let i=-1;i<=1;i++){
          O(2+i*6,29,3.7,6,rock,ink,1.2);
          O(2+i*6,32,2,2,lava);
          O(2+i*6,31,1.3,.95,gold);
        }
      }),d*swing*.26);
      cache('ape',22,37,28,()=>{
        P('M-12 9L-3 12L7 9L1 24L-4 25Z',lava,ink,1.6);
        P('M-14 -6L-18 -22L-11 -18L-8 -30L0 -23L6 -32L12 -19L17 -23L16 -7L10 8L-2 12Z',ash,ink,2.2);
        P('M-13 -17L-1 -13L10 -21L15 -15L9 -9L14 -3L11 5L-5 5L-10 -1L-7 -8Z','#aa4436',ink,1.6);
        P('M-14 -18L2 -14L11 -21L15 -17L5 -10L-3 -11Z',lava,null);
        eyes(-3,-10,.23,.8); eyes(9,-11,-.21,-.8);
        O(4,-5,5,3,ink);
        P('M-6 1L-9 -7L0 0L8 0L14 -7L12 1Z',bone,ink,1.2);
        seal(0,15,.74);
      });
    });
  }
  function wolfHead(light) {
    const mane=light?'#cc772f':'#55314b', coat=light?'#ffda92':'#86609b';
    P('M-13 -1L-17 -18L-5 -12L3 -11L9 -18L11 -4L19 2L15 10L6 9L-4 14L-14 12L-10 8L-19 5Z',mane,ink,2);
    P('M-14 -14L-4 -8L7 -15L7 -6L14 2L3 1L-1 6L-9 2L-7 8L-14 5L-9 0Z',coat,null);
    P('M-5 2L3 5L11 2L18 3L14 10L3 9L-4 12L-11 7L-4 8Z',shell,ink,1.2);
    P('M1 7L14 5L12 8L5 10Z',ink,null);
    P('M2 7L7 6L6 12ZM9 6L13 5L11 10Z',bone,ink,.8);
    P('M-7 -6L3 -8L0 -2L2 1Z',team.col,ink,1);
    eyes(5,-2,.18,.88);O(17,2,3,2,ink);
  }
  function warden({step,bob,swing}) {
    feet(step,false,shade,13,-12,1);
    A(-17,-17,1,1,()=>{
      P('M2 5Q-16 4 -17 -6L-19 -16L-14 -13L-16 -27L-5 -23L-1 -12L-7 -14Q-6 -5 4 -3Z','#754060',ink,1.7);
      P('M-15 -17L-17 -28L-10 -23L-10 -29L-2 -21L-1 -12L-7 -16L-11 -13Z',shell,ink,1.3);
    },.13*bob+.07*step);
    feet(step,true,'#77416c',13,-11,1);
    cache('wolfBody',28,40,4,()=>{
      P('M-22 -13L-25 -27L-12 -34L10 -30L18 -18L10 -9L2 -14L-15 -10Z','#794663',ink,1.7);
      P('M-12 -30L-1 -33L6 -24L5 -11L-4 -8L-16 -12L-10 -18Z',team.col,ink,1.6);
      L(gold,1.8,-14,-12,-5,-10,4,-14);
      L(team.dark,2,-5,-27,-11,-20,-6,-15);
    });
    A(12+5*swing,-44+bob+4*swing,.98,.98,()=>cache('wolfSun',22,21,18,()=>wolfHead(true)),-.24+.21*swing);
    A(3+8*swing,-27-bob+3*swing,.95,.95,()=>cache('wolfMoon',22,21,18,()=>wolfHead(false)),.16+.14*swing);
    seal(-9,-15,.58);
  }
  function eclipse(){
    for(let i=0;i<12;i++) A(0,0,1,1,()=>{
      P('M-6 -17Q-2 -26 8 -32L6 -24L11 -21L4 -15Z',vermilion,ink,1.5);
      P('M-4 -19L5 -29L3 -21L6 -22L3 -18Z',gold,null);
    },i*Math.PI/6);
    O(0,0,22,22,'#441e34',ink,2.5);O(0,0,19,19,'#211e32',gold,2.6);
    P('M-17 -1Q-12 -20 6 -16Q-4 -13 -7 -9L-3 -10L-10 -4L-8 -6L-16 5Z',sun,null);
  }
  function godHound(){
    const dark='#33263c',copper='#91464a';
    P('M-19 -5L-27 -18L-19 -16L-20 -34L-6 -26L3 -21L12 -29L12 -15L18 -9L24 -5L32 0L28 13L17 13L8 9L10 19L-2 13L-14 17L-11 13L-25 11L-18 4L-30 -1Z',dark,ink,2.1);
    P('M-20 -31L-9 -18L-15 -20L-10 -11L-17 -13Z M4 -19L11 -26L10 -12Z',vermilion,null);
    P('M-24 -15L-8 -7L-15 -13L-9 -19L-4 -10L3 -15L8 -7L16 -10L11 -2L2 4L-5 5L-14 9L-9 2L-21 2L-13 -3Z',copper,null);
    P('M-10 -18L-1 -15L2 -7L-7 -3L-3 -9Z M-4 -20L3 -28L7 -18L5 -9Z',gold,ink,1.3);
    P('M-15 -8L1 -2L12 -6L22 -4L18 0L12 1L6 9L1 3L-10 8L-5 1Z',ink,null);
    P('M-6 -6L7 -1L12 -3L4 3Z',sun,null);
    O(6,.5,1,2,vermilion);
    P('M10 6L21 4L32 1L28 10L17 15L4 11Z',rust,ink,1.6);
    P('M8 5L15 5L13 15Z M23 4L29 2L23 11Z M16 12L19 7L21 12Z',bone,ink,1);
    O(28,.3,5,3,ink);L(gold,1.5,29,-.5,31,0);
    seal(-8,13,.82);
  }
  function titan({step,swing,bob},t){
    A(-14,-61,1+.04*bob,1+.04*bob,()=>cache('sun',36,36,36,eclipse),.28*t);
    glow(-12,-60,31,'#ff5b213c');
    A(-20,-28,1,1,()=>{
      P('M6 6Q-19 8 -23 -6L-29 -4L-24 -15L-29 -31L-21 -24L-15 -33L-12 -12L-5 -16L-8 -8L7 -3Z',rust,ink,2);
      P('M0 3Q-21 3 -19 -19L-15 -11L-13 -16Q-14 -5 0 -2Z',gold,null);
    },.1*bob+.16*step);
    feet(step,false,shade,15,-17,1.28);
    feet(step,true,'#714452',17,-15,1.28);
    cache('hound',37,53,2,()=>{
      P('M-26 -12L-30 -23L-26 -37L-9 -43L18 -44L24 -24L14 -16L5 -10L-7 -16Z','#412b45',ink,2.3);
      P('M-27 -26L-24 -36L-12 -39L-19 -32L-5 -33L-18 -26L-8 -27L-17 -19Z',vermilion,null);
      P('M-12 -43L2 -49L18 -44L13 -15L4 -6L-9 -15L-5 -22Z',team.mid,ink,2);
      P('M-10 -40L-2 -44L2 -22L6 -16L4 -10L-6 -16L-2 -21Z',team.col,null);
      L(gold,2,-8,-15,4,-7,14,-14);
    });
    A(14+7*swing,-38+bob+7*swing,1,1,()=>cache('maw',35,38,29,godHound),-.17-.46*swing);
    if(swing>.1)glow(42,-39,16*swing,'#ffd41cbb');
  }
  function seeker({step,bob,swing}){
    for(const side of [-1,1])for(let j=0;j<4;j++){
      const x=-19+j*8,y=side*4-11;
      const stride=side*(j%2?step:-step);
      L(ink,4.6,x,y,x-3,y-5,x-10+stride*3,y+9);
      L('#f19a34',1.9,x,y,x-3,y-5,x-10+stride*3,y+9);
    }
    const angle=.18*swing+.075*bob;
    A(-15,-18,1,1,()=>{
      const parts=[[-3,-5],[-8,-13],[-9,-22],[-6,-31],[1,-38],[11,-41],[21,-39],[29,-34]];
      parts.forEach(([x,y],j)=>A(x,y,1,1,()=>{
        O(0,0,7-j*.28,6.8-j*.2,j%2?sand:'#924038',ink,1.7);
        L(gold,2,-4,-2,-2,-4,2,-4);
      },j*.42));
      A(32,-28,1,1,()=>{
        P('M-5 -6L1 -11L11 -7L14 1L10 7L1 11L5 3L-4 1Z',gold,ink,1.7);
        P('M-3 -5L3 -8L10 -4L6 2L-2 0Z',team.col,ink,1.4);
      },swing*.39);
    },angle);
    for(const i of [1,-1]){
      A(13+5*swing,-18-9*i+swing*i*4,1,i,()=>{
        P('M-5 4L-4 -3L6 -5L12 -12L22 -9L12 -5L16 -1L23 2L13 5L6 1Z','#eb8332',ink,1.8);
        P('M7 -5L12 -11L19 -9L12 -8L10 -4Z',sun,null);
        O(3,-1,3,4,team.col,ink,1.35);
      },-.21*i+.4*swing*i);
      if(i===1){
        cache('scorpion',23,34,4,()=>{
          P('M-21 -11L-20 -24L-11 -30L6 -27L18 -17L17 -9L11 -7L-5 -8Z',sand,ink,1.8);
          for(let k=0;k<3;k++)A(-15+k*6,-19,1,1,()=>{
            P('M-4 5L-5 -6L-1 -10L4 -7L2 4L-2 8Z',k===1?team.col:gold,ink,1.35);
          });
          P('M0 -21L4 -27L14 -23L19 -16L17 -10L4 -8Z',rust,ink,1.6);
          eyes(11,-18,-.11,.81);
          P('M9 -12L17 -14L14 -8Z',bone,ink,.9);
        });
      }
    }
    if(swing>.25)glint(29,-39,5*swing,sun);
  }
  function hydraSkull(prime){
    P('M-9 8L-10 -3L-16 -12L-7 -9L-8 -18L1 -13L6 -18L8 -10L13 -7L13 -3L19 1L16 8L6 11L0 6L-4 11Z',prime?'#22ba94':'#3a937b',ink,2);
    P('M-12 -10L-6 -7L-6 -15L0 -10L5 -15L6 -7L-1 -2Z',prime?gold:'#b6e962',ink,1.4);
    P('M-8 1L-1 1L8 -2L12 0L17 3L13 9L5 10L0 6L-4 10Z','#1b484a',null);
    eyes(6,-4,-.23,1.07);
    P('M1 4L17 2L16 6L9 10L2 9Z',shade,ink,1.2);
    P('M3 4L8 4L7 12ZM13 3L16 3L14 8Z',bone,ink,.8);
    O(15,.3,1.7,1,ink);
    if(prime){L('#f47284',1.5,10,6,18,9,24,7,18,9,22,12);seal(-5,7,.7)}
  }
  function avatar({step,bob,swing},t){
    const heads=[[-37,-55],[-22,-72],[0,-82],[22,-72],[37,-55],[-32,-36],[-13,-51],[29,-33],[9,-39]];
    for(let i=0;i<heads.length;i++){
      let [x,y]=heads[i],side=x<0?-1:1;
      const prime=i===8,scale=prime?.91:i<5?.63:.67;
      const strike=swing*(i===8||i===7||i===4?1:0),wave=Math.sin(t*3+i*2.3);
      x+=wave*1.9+step*1.2+(prime?11:4)*strike;
      y+=2.1*Math.cos(t*3.2+i*2.1)+strike*4;
      const a=x*.5,b=y*.49;
      const neck='M'+x*.32+' -8Q'+a+' '+b+' '+(x-side*5)+' '+(y+1);
      P(neck,null,ink,prime?17:12);
      P(neck,null,i<5?'#28645c':'#1c9677',prime?13:9);
      P(neck,null,prime?gold:'#84cf67',prime?5:2.7);
      A(x,y,i<2||i===5?-scale:scale,scale,()=>cache(prime?'crown':'heads',26,21,17,()=>hydraSkull(prime)),.12*wave-.16+strike*.15);
    }
    A(0,.49*bob,1,1,()=>cache('base',50,29,12,()=>{
      P('M-24 -4Q-50 -9 -50 -24Q-42 -15 -20 -18L11 -14Q35 -21 43 -16L49 -9L42 -3L16 3L-8 5Z','#125657',ink,2);
      O(-6,-10,35,9,'#368c71',ink,1.9);
      O(8,-5,31,8,'#277b61',ink,1.7);
      for(let i=-3;i<=3;i++)L('#aff062',2,-5+i*10,-11,-1+i*10,-8,2+i*10,-11);
      P('M-16 -20L0 -13L17 -20L12 -2L0 6L-12 -1Z',team.col,ink,1.9);
      L(gold,2,-14,-14,-10,-2,0,5,12,-3,15,-14);seal(0,-7,.85);
    }));
    if(swing>.1)glow(28,-31,12*swing,'#92ef45aa');
  }
  function unit(e,t,colors,pose) {
    team=colors; key=e.team+e.type;
    if(e.type==='flyer') flyer(t,pose);
    else ({worker,melee,ranged,heavy,mage,vanguard,sage,warden,titan,seeker,avatar})[e.type](pose,t);
  }
  // Cracked basalt plinths, painted beams and tusks recur at different scales.
  function basalt(x,y,sx,sy,hot=false) {
    A(x,y,sx,sy,()=>{
      P('M-23 -2L-20 -26L-14 -43L5 -48L18 -35L25 -7L14 5L-9 7Z','#392933',ink,2.1);
      P('M-21 -4L-19 -24L-13 -42L1 -34L-1 -15L-9 5Z','#654447',null);
      P('M-14 -42L5 -47L16 -35L3 -31Z','#996651',null);
      P('M4 -28L16 -34L22 -7L10 -10L3 3Z','#4c3840',null);
      P('M-16 -15L-12 -38L-6 -31Z','#8d5f50',null);
      if(hot) {
        P('M-11 -42L0 -33L-6 -18L4 -22L-3 2L0 -15L-11 -11L-4 -31Z',vermilion,null);
        L(gold,1.6,-8,-38,-2,-31,-9,-15,1,-19);
      }
    });
  }
  function steppe(w,h) {
    A(0,0,w/64,h/20,()=>{
      P('M-63 -2L-48 -14L5 -23L51 -14L63 -5L58 7L9 19L-46 13Z',rock,ink,2.4);
      P('M-61 -3L-46 -13L0 -21L55 -11L61 -4L10 11L-42 6Z','#775047',null);
      L('#b3734f',1.8,-60,-2,-42,6,10,11,60,-4);
      L(ink,1.5,-22,9,-21,15,4,18,7,12);
      for(let i=-2;i<=2;i++) {
        const x=i*21,y=12-Math.abs(i)*2;
        P('M'+x+' '+y+'l7 -1l-6 5Z',gold,null);
      }
    });
  }
  function pennant(x,y,size,ang=0) {
    A(x,y,size,size,()=>{
      P('M-13 0L13 0L13 40L8 35L0 47L-9 37L-13 42Z',team.mid,ink,1.8);
      P('M-11 0L10 0L9 27L1 39L-7 31Z',team.col,null);
      P('M-11 4L-3 5L-6 17L-8 29Z',team.hi,null);
      P('M0 8L8 18L3 27L0 23L5 18L0 15L-4 18L-1 30L-8 19Z',team.dark,null);
      L(ink,6,-15,0,15,0);
      L(gold,2.4,-15,-1,15,-1);
      O(0,0,3,3,sun,shade,1);
    },ang);
  }
  function rod(x,y,s,ang=0) {
    A(x,y,s,s,()=>{
      L(ink,10,0,0,0,-68); L('#8d4628',6,0,0,0,-68); L('#d18a39',1.7,-2,0,-2,-68);
      A(0,-64,.67,.8,fang);
      for(const z of [0,-5,-53,-58]) L(gold,2,-5,z-1,5,z+1);
    },ang);
  }
  function skull() {
    P('M-52 -9L-47 -32L-34 -44L-17 -51L11 -48L35 -45L47 -31L51 -12L41 8L25 15L20 29L0 36L-20 29L-27 14L-42 9Z',shell,ink,2.6);
    M(d=>{
      P('M0 -45L16 -44L36 -38L45 -19L38 6L24 10L18 25L3 31L11 2L6 -20Z',d===1?'#d8ad73':bone,null);
      P('M9 -8L24 -21L42 -25L40 -6L31 3L18 2Z',shade,'#805133',2);
      P('M12 -9L24 -15L41 -22L33 -8L22 -3Z',vermilion,ink,1.5);
      P('M16 -9L35 -17L30 -10L23 -6Z',gold,null);
      P('M13 -9L32 -24L43 -28L39 -35L29 -34L23 -28L20 -32Z',shell,'#976544',1.6);
      P('M5 4L13 14L4 17Z',rock,shade,1.2);
      L(sand,1.8,17,2,21,7,25,8);
      L('#a57345',1.4,20,-45,19,-40,25,-36);
    });
    P('M-13 -39L0 -53L14 -40L7 -19L0 -4L-8 -21Z',rock,ink,2);
    seal(0,-32,1.24);
  }
  function base(rig) {
    rig.part(0, 'bed', ()=>{
      steppe(99,32);
    });
    rig.wings(.14,()=>{
      basalt(51,-31,1.58,1.78,true);
      basalt(77,-12,.96,1.3);
      A(78,-40,1.66,2.2,fang,.4);
      rod(60,-14,1.16,.12);
      pennant(74,-83,1.28,.09);
      basalt(60,3,1.27,1.05,true);
    });
    rig.part(0.28, 'raise', ()=>{
      P('M-67 -12L-53 -60L0 -109L53 -60L67 -12L26 16H-26Z','#321d2b',ink,3);
      P('M-44 10Q-38 -58 0 -62Q40 -56 44 10Z',fade(0,-39,0,10,'#180f1c','#3b1926','#b63a22'),ink,3);
    });
    rig.part(0.39, 'hoist', ()=>{
      P('M-36 10L0 0L36 10L55 30L0 38L-54 29Z','#5d3d3d',ink,2);
      for(let i=0;i<4;i++){
        const y=10+i*6,w=27+i*5;
        L(ink,3,-w,y,0,y+5,w,y);
        L('#c59062',1.5,-w+1,y-1,0,y+4,w-1,y-1);
      }
    });
    rig.part(0.54, 'grow', ()=>{
      M(()=>{
        P('M24 -87Q66 -89 82 -146Q91 -97 61 -71L41 -62Z',shell,ink,3);
        P('M35 -84Q69 -89 81 -140Q78 -97 59 -81L47 -75Z',bone,null);
        L(sand,3,61,-105,72,-100,78,-100);
        P('M19 -55L53 -59L54 -38L43 16L30 26L31 -21Z',shell,ink,2.6);
        P('M47 -45L51 -51L42 15L32 23Q44 1 47 -45Z',sand,null);
        L(bone,3,26,-39,35,-22,34,11);
        P('M10 -49L24 -49L19 -20L13 -12Z',bone,ink,2);
        A(60,9,1.38,2,fang,.36);
        A(76,6,1.2,1.5,fang,.61);
        pennant(60,-32,1.01,.07);
      });
    });
    rig.part(0.69, 'drop', ()=>{
      A(0,-78,1.12,1.04,skull);
    }, {cy:-70,y:-4*rig.wave-10*rig.kick,a:.036*rig.wave});
    rig.part(0.84, 'drop', ()=>{
      A(0,-122,1.45,1,fang);
    }, {y:-4*rig.wave});
  }
  function mushroom(x,y,s,cap,a) {
    A(x,y,s,s,()=>{
      P('M-12 -35Q-4 -12 -21 1Q-8 10 15 3L10 -34Z',shell,ink,2.2);
      P('M-10 -25L5 -19L1 1L14 3L7 -28Z',sand,null);
      O(0,-27,32,10,'#994335',ink,1.9);
      for(let i=-3;i<=3;i++) L('#ffd791',1.5,0,-32,i*8,-22-Math.abs(i)*.9);
      P('M-34 -27C-35 -42 -20 -60 0 -60C25 -60 25 -39 35 -30Q20 -18 -3 -25Q-27 -30 -34 -27Z',cap,ink,2.1);
      P('M-31 -31Q-20 -59 0 -58Q18 -57 21 -43Q5 -54 -13 -40Z','#ffd78171',null);
      P('M5 -25Q22 -34 16 -47L33 -31Q25 -23 5 -25Z','#69223756',null);
      for(const [u,v,w] of [[-17,-40,5],[-4,-50,6],[6,-35,4],[18,-39,2.6],[-3,-32,1.8]])
        O(u,v,w,w*.62,bone);
    },a);
  }
  function house(rig) {
    rig.part(0, 'bed', ()=>{
      steppe(47,17);
      O(0,-1,40,13,'#656933',ink,1.7);
    });
    rig.part(0.22, 'grow', ()=>{
      mushroom(13,-6,.97,team.mid,.34);
    }, {a:rig.wave*.13});
    rig.part(0.39, 'grow', ()=>{
      mushroom(-5,2,1.29,'#d33c29',-.1);
    }, {a:-rig.wave*.093,sy:1+.05*rig.wave});
    rig.part(0.56, 'raise', ()=>{
      P('M-19 5Q-12 -20 0 -19Q10 -16 10 4Z',shade,ink,1.6);
      P('M-13 4Q-8 -16 0 -15Q6 -13 6 4Z',fade(0,3,0,-14,'#ffd32d','#fd5b16','#80251e'),null);
    });
    rig.part(0.72, 'grow', ()=>{
      mushroom(-31,7,.52,'#e58623',-.35);
      mushroom(27,9,.61,team.col,.18);
      mushroom(15,14,.37,vermilion,-.11);
      pennant(-19,-30,.72,-.11);
    });
  }
  function barracks(rig) {
    rig.part(0, 'bed', ()=>{
      steppe(79,30);
    });
    rig.part(0.17, 'grow', ()=>{
      M(()=>{
        basalt(49,-17,1.23,1.53,true);
        for(let i=0;i<3;i++){
          const x=13+i*15;
          A(x,-18,.91,.92,()=>rod(0,0,1,.11));
          A(36+i*15,12-i*4,1,.78,()=>rod(0,0,1,.11));
        }
        L(ink,10,30,2,73,-9);
        L('#ab5e29',6,30,2,73,-9);
        A(56,-32,1.56,2,fang,.32);
      });
    });
    rig.part(0.27, 'raise', ()=>{
      P('M-40 7L-41 -56L-25 -70L22 -70L39 -55L39 7L22 15L18 -37H-18L-23 16Z','#60302b',ink,2.6);
      L('#201b2d',8,-18,7,18,7);
    });
    rig.part(0.43, 'drop', ()=>{
      for(let i=-2;i<=2;i++) L('#42212a',5,i*7,-42,i*7,7);
    }, {y:-12*(rig.wave+1)-10*rig.kick});
    rig.part(0.52, 'grow', ()=>{
      M(()=>{
        P('M19 -54L39 -48L33 -23L20 12L8 21L12 -24Z',shell,ink,2.4);
        P('M25 -40L32 -45L29 -21L13 15Z',sand,null);
        A(55,15,1.3,1.42,fang,.32);
        pennant(44,-30,1.04,-.04);
      });
    });
    rig.part(0.62, 'drop', ()=>{
      // The training pen has a timber lintel and a hammered bronze boar mask.
      P('M-60 -71L-3 -81L58 -73L52 -55L-51 -53Z','#8c4333',ink,2.1);
      P('M-56 -67L0 -78L49 -70L-15 -70Z','#d6763b',null);
      L(gold,2,-43,-58,-22,-60,-4,-59,40,-59);
      M(()=>{
        P('M13 -69L39 -86L30 -62L18 -57Z',team.mid,ink,2);
        L(team.col,3,22,-67,33,-78,28,-66);
      });
    });
    rig.part(0.8, 'lock', ()=>{
      P('M-25 -72L-20 -89L0 -99L22 -85L25 -72L15 -52L0 -41L-15 -52Z','#a6532b',ink,2.1);
      P('M-21 -75L-17 -88L0 -97L-4 -81L-12 -76L-15 -62Z','#de8f32',null);
      M(()=>{
        P('M3 -70L20 -76L16 -65L6 -62Z',rust,ink,1.6);
        L(gold,2,6,-67,17,-72);
        P('M8 -52Q26 -50 29 -69Q36 -48 10 -45Z',bone,ink,2.2);
      });
      O(0,-52,14,9,gold,ink,1.7);
      M(()=>O(6,-51,2.7,4,shade));
      seal(0,-81,.97);
    }, {cy:-73,a:rig.wave*.06});
  }

  function temple(rig) {
    rig.part(0, 'bed', ()=>{
      steppe(70,25);
    });
    rig.part(0.14, 'grow', ()=>{
      M(()=>{
        basalt(42,-12,.94,.97,true);
        rod(38,-13,1.19,.15);
        pennant(56,-90,1.16,.19);
        A(32,1,1.43,2.8,fang,.34);
        A(53,4,1.36,1.51,fang,.36);
      });
    });
    rig.part(0.28, 'raise', ()=>{
      P('M-17 -35L-28 -101L0 -121L28 -101L17 -35Z','#86422e',ink,2.5);
      P('M-19 -96L0 -116L19 -96L7 -85L0 -90L-12 -82Z',team.col,ink,2);
      P('M-17 -76L0 -89L17 -76L12 -59H-12Z',team.dark,ink,1.6);
    });
    rig.part(0.44, 'drop', ()=>{
      M(()=>{
        P('M3 -84L24 -94L20 -82L4 -73Z',gold,ink,1.5);
        L(shade,2,7,-82,20,-88);
        L(gold,2,24,-100,16,-107,7,-102,15,-95);
      });
      seal(0,-95,.94);
    }, {y:5*rig.wave});
    rig.part(0.35, 'hoist', ()=>{
      P('M-46 -41L47 -41L34 -23L19 -14L26 2L39 10L0 22L-39 10L-25 2L-18 -14L-34 -23Z','#60302a',ink,2.6);
      P('M-36 -33L-7 -20L19 -22L31 -28L19 -15L-17 -14Z',gold,ink,1.8);
    });
    rig.part(0.57, 'drop', ()=>{
      O(0,-39,46,12,gold,ink,2.6);
      O(0,-39,41,8,'#931d23',shade,1.9);
      for(let j=-2;j<=2;j++) A(j*13,-37,.84,j%2?1.22:.87,spark,j*.21);
    });
    rig.part(0.71, 'grow', ()=>{
      M(()=>{
        A(19,12,1.25,1.37,fang,.31);
        basalt(40,9,.8,.48,true);
      });
    });
    rig.part(0.83, 'fan', ()=>{
      pennant(0,-21,.9);
    }, {cy:-24,a:.14*rig.wave});
  }
  function roost(rig) {
    rig.part(0, 'bed', ()=>{
      steppe(69,26);
    });
    rig.part(0.16, 'grow', ()=>{
      M(()=>{
        basalt(34,-11,1.08,1.41);
        basalt(19,-3,1.2,1.64,true);
        basalt(43,6,1,.72,true);
        A(39,-50,1.48,2.45,fang,.3);
        pennant(45,-41,.96,.12);
      });
    });
    rig.part(0.42, 'fan', ()=>{
      for(let i=-3;i<=3;i++){
        A(i*10,-71,1,1,()=>{
          P('M0 5L-11 -24L-5 -21L0 -53L10 -22L4 -25L7 -6Z',i%2?rust:vermilion,ink,1.9);
          P('M-4 -20L0 -48L3 -30L0 -35L1 -14Z',gold,null);
        },i*.28);
      }
    }, {cy:-71,sx:1+.13*rig.wave});
    rig.part(0.34, 'drop', ()=>{
      O(0,-63,58,16,'#6e3529',ink,2.2);
    });
    rig.part(0.76, 'drop', ()=>{
      for(const j of [-1,1,0]){
        A(j*19,j?-78:-74,1,1,()=>{
          O(0,0,12,17,team.col,ink,2);
          P('M-11 1L-5 -2L-1 2L7 -5L11 -3Q8 20 -4 15Z',team.mid,null);
          O(-4,-9,3,4,team.hi);
          O(4,5,3,2,gold);
        },j*.34);
      }
    }, {cy:-69,a:.1*rig.wave,y:-3*rig.wave});
    rig.part(0.51, 'fold', ()=>{
      P('M-59 -64L-14 -55L37 -56L58 -63L40 -36L0 -29L-41 -38Z','#713925',ink,2.2);
      for(let j=0;j<3;j++){
        const x=57-j*7,y=-60+j*8;
        L(ink,6,-x,y-6,-x*.57,y+5,3,y+9,x*.63,y+5,x+5,y-8);
        L(j%2?gold:'#c07639',3,-x,y-6,-x*.57,y+5,3,y+9,x*.63,y+5,x+5,y-8);
        L('#e7ad5a',2.4,-x-3,y-6,6,y+9,x,y);
      }
    });
    rig.part(0.65, 'grow', ()=>{
      M(()=>{
        L(shade,4,39,-67,30,-39);
        L(gold,2,35,-62,26,-37);
      });
      pennant(0,-50,1.22);
    });
  }
  function tower(rig) {
    rig.part(0, 'bed', ()=>{
      steppe(51,18);
    });
    rig.part(0.21, 'grow', ()=>{
      M(()=>{
        basalt(21,-5,1.07,1.16,true);
        A(24,-13,1.54,2.5,fang,.35);
        A(34,-6,1.24,1.6,fang,.32);
        A(16,-46,1.15,2.44,fang,.25);
      });
    });
    rig.part(0.34, 'raise', ()=>{
      P('M-12 -112L0 -127L14 -112L23 -71L13 -21L0 6L-18 -11L-23 -62Z',rock,ink,2);
      P('M-11 -111L0 -124L1 -52L-16 -20L-22 -62Z','#965042',null);
      P('M-1 -123L9 -104L2 -111L1 -93L-8 -102Z',vermilion,shade,1.4);
      L(gold,2,-1,-121,2,-110,-3,-112,0,-100);
    });
    rig.part(0.56, 'grow', ()=>{
      M(()=>{
        P('M4 -60L26 -72L23 -50L10 -40L0 -44Z',team.mid,ink,2);
        P('M6 -56L22 -66L21 -58L3 -50Z',team.col,null);
        L(gold,2,0,-47,14,-49,22,-55);
        A(21,4,1.84,1.87,fang,.43);
      });
    });
    rig.part(0.68, 'lock', ()=>{
      O(0,-75,19,19,team.dark,ink,2.1);
      O(0,-75,14,14,vermilion,gold,2);
    }, {cy:-75});
    rig.part(0.8, 'drop', ()=>{
      P('M-8 -75L0 -88L8 -75L0 -62Z',sun,ink,1.7);
      L(ink,3,0,-82,0,-68);
    }, {x:rig.wave*5,cy:-75,sy:1-.6*rig.strike});
    rig.part(0.76, 'fan', ()=>{
      pennant(0,-39,.99);
    }, {cy:-39});
  }
  function relic(rig) {
    rig.part(0, 'bed', ()=>{
      steppe(72,27);
    });
    rig.part(0.12, 'grow', ()=>{
      M(()=>{
        basalt(50,-7,.95,1.04,true);
        rod(50,4,1.39,.11);
        A(40,9,1.22,1.93,fang,.37);
        pennant(55,-41,1.11,.06);
      });
    });
    rig.part(0.29, 'drop', ()=>{
      O(0,-58,53,50,'#9d3326',ink,3);
      for(let i=0;i<16;i++) {
        const a=Math.PI*i/8;
        L('#52242c',3,52*Math.cos(a),50*Math.sin(a)-58,43*Math.cos(a),43*Math.sin(a)-50);
      }
    });
    rig.part(0.42, 'fold', ()=>{
      O(0,-51,51,48,team.mid,ink,2.7);
      O(0,-51,46,44,team.col,gold,2);
      O(0,-51,39,37,fade(-16,-99,25,-22,bone,'#e4bd72','#b8703f'),ink,2.3);
      for(let j=0;j<20;j++) {
        const a=j*Math.PI/10;
        O(43*Math.cos(a),-51+41*Math.sin(a),2.45,2.45,sun,shade,1.2);
      }
    }, {cy:-51,sx:1+rig.beat*.052,sy:1+rig.beat*.052});
    rig.part(0.62, 'lock', ()=>{
      A(0,-51,1,1,()=>{
        M(()=>{
          P('M-1 -8L14 -17L22 -11L27 -18L26 -25L32 -16L26 -3L13 -7L6 3L13 8L23 2L32 6L24 15L25 6L15 13L5 10L1 14Z',shade,null);
          P('M7 -18L14 -27L22 -25L21 -18L16 -23L14 -19Z',rust,null);
          P('M8 15L15 21L23 15L16 27L4 20Z',shade,null);
        });
        P('M-5 -23L4 -30L6 -18L-4 -11L5 -10L0 0L-10 1L-3 -7L-12 -7Z',rust,null);
        O(0,5,6,6,gold,shade,2);
      });
    }, {cy:-51,a:rig.beat*.095});
    rig.part(0.5, 'grow', ()=>{
      M(()=>{
        basalt(33,9,.78,.52);
        A(19,15,1.03,1.2,fang,.24);
      });
    });
    rig.part(0.78, 'drop', ()=>{
      seal(0,5,1.35);
    });
  }
  function forge(rig){
    rig.part(0, 'bed', ()=>{
      steppe(73,27);
    });
    rig.part(0.13, 'grow', ()=>{
      M(()=>{
        basalt(45,-5,.96,1.42,true);
        basalt(30,-32,1.02,1.2);
        A(47,-23,1.72,2.63,fang,.29);
      });
    });
    rig.part(0.48, 'hoist', ()=>{
      O(-1,-77,38,38,fade(0,-116,0,-40,'#fff8b0','#ff8a38','#db3730'),ink,2);
      O(-1,-77,33,33,null,sun,1.75);
      O(-10,-87,7,6,'#ffcb73');O(-22,-94,3,3,'#ffbc71');
    }, {y:-6*rig.wave-8*rig.kick});
    rig.part(0.7, 'grow', ()=>{
      // The silhouette of a pack leader is picked out by the amber moon.
      P('M-33 -56L-23 -73L-31 -79L-20 -80Q-16 -87 -12 -92L-19 -99L-4 -95L-3 -104L3 -98L14 -104L24 -105L22 -97L16 -92L29 -95L23 -89L9 -83L12 -73L23 -66L12 -65L28 -56Z','#2c2034',ink,1.8);
      P('M-28 -60L-17 -74L-24 -78L-19 -77L-13 -86L-5 -93L-13 -73L-9 -75L-17 -61Z','#76415a',null);
      P('M-1 -93L7 -96L4 -92L0 -91Z',sun,null);
    }, {cy:-57,a:rig.wave*.14,y:-3*rig.wave});
    rig.part(0.24, 'raise', ()=>{
      P('M-60 -11L-49 -48L-35 -54L-22 -70L5 -68L29 -65L37 -55L47 -50L61 -13L44 8L25 12L-23 12L-43 6Z',rock,ink,2.4);
      P('M-58 -18L-45 -47L-29 -50L-18 -66L-1 -63L-23 -44L-37 -40L-49 -18Z','#885252',null);
    });
    rig.part(0.39, 'grow', ()=>{
      P('M-32 8L-28 -22L-17 -39L0 -50L18 -42L29 -31L37 8Z',shade,ink,2.2);
      P('M-26 9L-21 -24L-4 -39L11 -35L22 -16L25 9Z',fade(0,-35,0,9,'#110f23','#36192c','#b52d26'),ink,2.2);
    });
    rig.wings(0.56,()=>{
      A(22,-37,1.84,1.58,fang,Math.PI-.19);
      A(8,-44,.99,.85,fang,Math.PI-.18);
      A(24,13,.99,.74,fang,.11);
      basalt(50,3,.69,.66);
      pennant(48,-51,1.02,-.13);
      P('M4 -19L13 -24L10 -18Z',gold,null);
    });
    rig.part(0.81, 'drop', ()=>{
      seal(0,-54,1.14);
    });
  }
  function shrine(rig){
    rig.part(0, 'bed', ()=>{
      steppe(74,28);
    });
    rig.part(0.14, 'grow', ()=>{
      M(()=>{
        basalt(47,-4,.95,1.31);
        basalt(24,-12,1.23,1.48);
        for(let i=0;i<3;i++) A(36+i*12,-54+i*7,1,1,()=>{
          P('M-7 0Q5 -25 -4 -44L3 -42Q20 -18 9 2Z',shell,ink,2);
          P('M2 -39Q14 -17 6 0L2 0Q9 -21 2 -39Z',sand,null);
        },i*.1);
      });
    });
    rig.part(0.25, 'raise', ()=>{
      P('M-42 -38L-25 -99L-4 -113L25 -96L40 -45L29 -14L-29 -15Z','#633747',ink,2);
    });
    rig.part(0.45, 'hoist', ()=>{
      for(let j=0;j<5;j++){
        const x=-5+j*1.5,y=-101+j*10;
        O(x,y,14+j*4,6.5,sand,ink,1.6);
        L(shell,3,x-10-j*3,y-3,x+10+j*3,y-4);
      }
    }, {cy:-56,sy:1+.19*rig.wave});
    rig.part(0.58, 'grow', ()=>{
      M(()=>{
        P('M11 -56Q53 -61 37 -106Q64 -100 58 -68Q54 -44 29 -40Z',sand,ink,2.3);
        P('M17 -56Q53 -61 40 -103Q57 -94 52 -71Q46 -53 30 -49Z',bone,null);
        for(let j=0;j<3;j++)L('#895443',1.8,42+j*1.7,-92+j*10,54+j*1.7,-94+j*10);
      });
    }, {cy:-49,sx:1+.095*rig.wave});
    rig.part(0.69, 'drop', ()=>{
      P('M-34 -45L-26 -64L-11 -75L9 -74L28 -63L37 -46L30 -30L21 -23L16 -2L-16 -2L-21 -26L-31 -29Z',fade(-26,-71,20,-10,bone,shell,sand),ink,2.6);
      M(()=>{
        P('M5 -43L31 -53L28 -39L13 -31L7 -36Z',ink,shade,1.5);
        P('M9 -41L26 -48L19 -38L13 -36Z','#b6ef59',null);
        P('M3 -22L9 -11L4 -12Z',shade,ink,1.8);
        P('M18 -69L27 -57L17 -52L21 -58L14 -59Z','#c57646',null);
        A(23,-25,1.25,1.2,fang,Math.PI+.36);
        basalt(49,3,.72,.66);
        pennant(48,-46,.89,.18);
        A(37,11,1.03,1.05,fang,.39);
      });
      P('M0 -72L-5 -59L1 -56L-5 -42L9 -57L4 -59L9 -70Z',rust,shade,1.1);
    }, {cy:-45,y:4*rig.wave-7*rig.kick});
    rig.part(0.35, 'fold', ()=>{
      O(0,3,27,10,ink,shade,1.8);O(0,3,23,6,'#93d34c',ink,1.5);
    });
    rig.part(0.8, 'grow', ()=>{
      M(()=>A(15,13,.77,.79,fang,.21));
      seal(0,12,.95);
    });
  }
  // Honeycomb vault and suspended gourd stores under a pair of curved tusks.
  function depot(rig){
    rig.part(0, 'bed', ()=>{
      steppe(69,27);
    });
    rig.part(0.14, 'grow', ()=>{
      basalt(-23,-19,1.33,1.34);basalt(14,-24,1.43,1.52);
      M(()=>{
        basalt(43,-7,.98,1.08);
        basalt(32,-34,.82,1.03);
        P('M17 -44Q51 -56 45 -87Q66 -81 59 -51Q55 -38 29 -29Z',sand,ink,2);
        P('M20 -44Q50 -55 48 -83Q57 -77 54 -56Q47 -43 20 -40Z',bone,null);
        L(rust,2,44,-60,58,-55,59,-60,46,-65);
      });
    });
    rig.part(0.32, 'raise', ()=>{
      P('M-43 -3Q-43 -63 1 -67Q37 -66 44 1L14 12L-20 11Z',shade,ink,2.6);
    });
    rig.part(0.48, 'fold', ()=>{
      for(let row=0;row<3;row++){
        const n=row+2;
        for(let j=0;j<n;j++)A((j-(n-1)*.5)*18.8,-47+row*16.1,1,1,()=>{
          P('M0 -11L9 -5V5L0 11L-9 5V-5Z',sand,ink,1.6);
          P('M0 -9L7 -4V4L0 8L-7 4V-4Z',fade(0,-8,3,10,shade,rust,gold),ink,1);
          P('M-6 -1Q-1 -5 6 -1L6 4L0 8L-6 4Z',gold,null);
          L(sun,1.9,-5,0,0,-2,3,-1);
        });
      }
    }, {cy:-38,y:rig.wave*4});
    rig.part(0.68, 'drop', ()=>{
      P('M-31 -62L-22 -80L0 -74L22 -80L31 -62L24 -53L0 -62L-24 -53Z',team.mid,ink,2);
      L(team.col,4,-26,-60,-20,-74,0,-69,20,-74,26,-60);
      seal(0,-69,1.3);
    });
    rig.part(0.56, 'grow', ()=>{
      M(()=>{
        pennant(48,-47,.85,-.12);
        for(const [x,y,s] of [[46,4,.82],[31,12,1.02],[56,9,.63]])A(x,y,s,s,()=>{
          P('M-7 -23L-3 -17Q-18 -4 -7 0L6 1Q18 -6 4 -17L9 -23Z',sand,ink,1.97);
          P('M-4 -16L3 -15L7 -2L0 -1L-8 -5Z',team.mid,ink,1.04);
          L(team.col,2.4,-5,-15,-3,-4,5,-5);
          L(gold,2.4,-7,-17,6,-18);
        });
      });
    });
    rig.part(0.81, 'hoist', ()=>{
      O(0,7,21,7,shade,ink,1.7);
      for(let i=0;i<6;i++){
        const x=-15+i*6;
        O(x,4-Math.sin(i*.61)*5,5.2,5.5,vermilion,ink,1.2);
        O(x-1,2-Math.sin(i*.61)*5,2,1.4,sun);
      }
      P('M-19 6L17 8L11 17H-14Z',sand,ink,1.7);
      L(rock,2,-14,9,-11,16,-6,9,0,16,6,10,11,16,16,9);seal(0,12,.71);
    });
  }
  function drives(type,t,rig){
    // Paired bone levers beat alternately. Each contact coincides with the
    // membrane's short pulse, including the faster first roll on completion.
    if(type==='relic'){
      M(side=>{
        const strike=rig.open*(1+side*Math.cos(t*2.6))/2;
        A(52,-22,1,1,()=>{
          L(ink,7,0,0,0,-59);L(sand,4,0,0,0,-59);
          O(0,-60,7.5,12,vermilion,ink,2);
          L(gold,2,-7,-58,7,-58);
          O(0,0,6,6,shell,ink,2);
        },.29-1.03*strike);
      })
    }else if(type==='base'||type==='forge'){
      const base=type==='base',s=base?1:.65;
      A(0,base?7:6,s,s,()=>{
        const gap=rig.open*(.66+.32*Math.sin(t*2.2));
        M(side=>{
          A(28+gap*5,-15,1,1,()=>{
            P('M-10 3L-23 -14L-21 4L-31 -6L-29 12H-4Z',bone,ink,1.65);
            L(sand,2,-27,7,-7,6)
          },-gap*.47);
          A(26,-31,1,1,()=>A(0,0,.82,1.3,fang,Math.PI),.2+.35*gap)
        })
      });
    }else if(type==='shrine'){
      for(let i=0;i<3;i++){
        const x=41+i*6,y=-27+(i%2)*14;
        M(()=>A(x,y,.7,.7,()=>A(0,0,1,1.22,fang),.25+.54*Math.sin(t*2.2-i*.75)*rig.open))
      }
    }else if(type==='temple'){
      // Suspended bone chimes swing from the carved fire bowl.
      M(side=>A(35,-37,1,1,()=>{
        L(ink,3,0,0,0,18);L(gold,1,0,0,0,18);
        A(0,16,.86,.78,fang,Math.PI);
        O(0,8,4,4,team.col,ink,1.4)
      },side*.39*rig.wave))
    }else if(type==='depot'){
      const y=-35+4*rig.wave;
      for(let i=-1;i<=1;i++){
        const flap=rig.open*(1+Math.sin(3*t+i*1.7))/2;
        A(i*19,y-7,1,1-.91*flap,()=>{
          P('M0 -2L8 2V11L0 16L-8 11V2Z',rust,ink,1.4);
          L(gold,2,-5,5,0,8,5,5)
        })
      }
    }
  }
  function building(e,t,colors,rig) {
    team=colors; key=e.team+e.type;
    const [,h]=Art.bounds[e.type];
    ({base,house,barracks,temple,roost,tower,relic,forge,shrine,depot})[e.type](rig);
    rig.live(.83,'fold',()=>drives(e.type,t,rig));
    if(rig.p<1)return;
    const beat=Math.sin(t*4);
    if(e.type==='base'||e.type==='barracks') {
      const s=e.type==='base'?1:.38;
      const y=e.type==='base'?-88:-69;
      M(()=>{
        glow(29*s,y,15*s,'#ff8f2f9b');
        glint(29*s,y,2.8+beat);
      });
    } else if(e.type==='depot'){
      glow(0,-30,29+beat*4,'#ffc93254');
      for(let n=0;n<3;n++){
        const phase=t*1.1+n*2.1;
        const x=36*Math.sin(phase),y=-35+17*Math.cos(phase*2+n);
        O(x,y,3.9,2.9,ink);
        L(gold,2,x,y-2,x,y+2);
        for(const i of [-1,1])O(x+i*1.9,y-3,1.62,2.36+.72*Math.sin(t*28),bone);
      }
    } else if(e.type==='forge'){
      M(()=>{
        glow(9,-20,12+beat*2,'#fe7b3284');
        glint(9,-20,2.1+beat);
      });
      glow(13,-90,18,'#ff78364a');
    } else if(e.type==='shrine'){
      M(()=>glow(17,-42,15+beat*4,'#daff457e'));
      glow(0,1,27,'#a6ff478e');
      for(let i=0;i<8;i++){
        const u=(i/8+t*.44)%1;
        const r=(1-u)*(2+i%4);
        O(17*Math.sin(i*4+u*2),2-u*35,r,r,'#b6f458a8','#d0ff809a',1);
      }
    } else if(e.type==='temple'){
      glow(0,-52,33+beat*4,'#ff9b1d9b');
      for(const d of [-1,1]) A(d*14,-38,1.21,1.4+beat*d*.23,spark,.14*d);
      A(0,-42,1.49,2.12+beat*.27,spark,.08*beat);
    } else if(e.type==='tower') {
      glow(0,-75,18+beat*4,'#ffd74099');
      glint(3,-79,3+beat);
    } else if(e.type==='house') {
      glow(-3,-5,19+beat*4,'#ffb63c83');
    } else if(e.type==='roost') glint(-4,-82,3+beat*1.5);
    else glint(0,-46,3+beat*1.5);
    for(let i=0;i<3;i++) {
      const v=(t*.82+i/3)%1;
      const x=(e.type==='house'?12:25)*Math.sin(i*3+v*3);
      const y=(e.type==='house'?-14:-h*.54)-v*35;
      O(x,y,1.65*(1-v),2.3*(1-v),sun);
    }
  }
  Art.register(1,{unit,building});
})();
