// The Bronze Court • tiled halls, cloud-sailing junks and clockwork beasts.
// Geometry is authored relative to the projected position of each actor.
(() => {
  'use strict';
  const ink='#171c2d',blue='#26436d',lapis='#366694',jade='#58b7b6',tile='#102940',
        gold='#efb44d',shine='#fff3b3',brass='#ae6033',bark='#512632',red='#ad382b',
        redHi='#fa6f35',stone='#9895a0',rock='#515165',ivory='#ede2bc',skin='#efad79';
  const {cos,sin,PI}=Math;
  let team;
  const {path:d,line:ln,oval:el,fade:grad,at,mirror:both,glint:twinkle,glow:halo,sprite}=Art.brush;
  function jewel(x,y,s,v=team.col){
    at(x,y,s,s,()=>{
      d('M0 -6L4 0L0 6L-4 0Z',v,ink);
      d('M-3.2 0L0 -5L0 2Z',shine,null);
    });
  }
  function brocade(x,y,s,reverse=1){
    at(x,y,s*reverse,s,()=>{
      d('M0 -1Q-9 -7 -17 -4L-13 -1Q-21 -3 -27 -10Q-26 -1 -17 2L-24 4Q-19 9 -10 5L-12 8L3 5Z',team.mid,ink,1.25);
      d('M-2 0Q-11 -5 -16 -3L-13 0L-23 -3Q-18 2 -7 2L-14 4Q-8 5 1 2Z',team.col,null);
      ln(team.hi,1,-14,-3,-8,-3,-4,-1);
    });
  }


  // Dynasty masonry, carved balconies, lacquered pillars and ceramic roofs.
  function terrace(){
    d('M-48 -6L-17 -19H15L48 -7V5L13 20H-13L-48 7Z',rock,ink,1.6);
    d('M-47 -6L-12 7V19L-47 6ZM-12 8H13V19H-12Z',stone,null);
    for(let i=0;i<4;i++){
      ln('#23273677',1,-43+i*9,0+i*4,-43+i*9,8+i*4);
      ln('#21233288',.95,17+i*9,8-i*4,17+i*9,18-i*4);
    }
    d('M-50 -8L-16 -21H16L50 -8V-3L13 13H-13L-50 -1Z','#77646a',ink,1);
    d('M-50 -8L-16 -21H16L50 -8L13 9H-13Z',grad(-27,-17,22,5,ivory,stone,rock),ink);
    ln('#fff3cd',1.1,-49,-8,-13,9,12,9,47,-7);
    for(let i=0;i<5;i++) at(0,5+i*4,1+.1*i,1,()=>{
      d('M-10 -2H10L11 0V3H-11V0Z',rock,ink,.85);
      d('M-10 -2H10L11 0H-11Z',stone,null);
      ln(ivory,.8,-10,0,10,0);
    });
    both(()=>{
      d('M10 4L16 2L22 20L21 24L16 26Z',rock,ink);
      d('M10 4L16 2L22 20L16 22Z',stone,ink,.75);
      ln(ivory,1.1,10,4,16,22);
      for(const [x,y] of [[13,5],[18,22],[42,-3]]){
        d('M'+(x-2)+' '+y+'v-7h4v7Z',stone,ink,.8);
        el(x,y-7,2.75,2.3,ivory,ink,.9);
      }
    });
  }
  function flag(x,y,s){
    at(x,y,s,Math.abs(s),()=>{
      ln(ink,3,0,0,0,-41);
      ln(gold,1.4,-.4,0,-.4,-41);
      jewel(0,-41,.72,gold);
      d('M1 -37Q10 -39 15 -36L15 -6L10 -10L3 -5Z',team.col,ink,1.3);
      d('M12 -36L15 -34L14 -8L10 -11L4 -7L3 -14L10 -14Z',team.mid,null);
      ln(ink,2.4,-2,-38,17,-37);
      ln(shine,1.15,-1,-38.5,16,-37.5);
      d('M4 -27L8 -31L12 -28L10 -24L12 -20L8 -17L5 -21L8 -22L5 -24Z',team.dark,null);
      ln(shine,.9,8,-28,10,-26,7,-24,9,-21);
      ln(gold,1.6,3,-15,13,-17);
    });
  }
  function roof(){
    d('M-50 -15Q-31 -12 -13 -26H13Q31 -12 50 -15L44 -6L18 5H-18L-43 -5Z',tile,ink,1.8);
    d('M-48 -13Q-27 -13 -13 -28H13Q27 -13 48 -13L16 1H-16Z',grad(0,-28,0,0,tile,lapis,blue),null);
    d('M-46 -13Q-24 -14 -13 -27L-17 -1Z',lapis,null);
    d('M46 -13Q24 -14 13 -27L17 -1Z',tile,null);
    both(side=>{
      for(let i=0;i<6;i++){
        const x=16+i*4.8,y=-.3-i*1.84;
        ln(tile,1,12,-24,x,y);
        ln(side===1?'#316491':'#6cbfca',.7,12,-25,x+1,y-1);
      }
      for(let i=0;i<5;i++){
        const x=1.7+i*3;
        ln(tile,.95,x*.75,-24,x,-1);
        ln('#64abc0',.65,x*.75-.9,-24,x-.9,-1);
      }
      d('M12 -27Q12 -12 15 1H19Q15 -8 14 -27Z',gold,ink,.95);
      d('M13 -28Q24 -15 41 -16L46 -21L45 -14Q33 -10 12 -25Z',gold,ink,.8);
      ln(shine,.95,14,-27,28,-17,41,-16,45,-20);
      d('M15 0Q43 -6 51 -18L49 -11Q40 -4 17 3Z',gold,ink,.9);
      ln(shine,1,18,0,34,-5,45,-11,49,-15);
      for(let i=0;i<5;i++)el(19+i*4.3,2-i*1.65,.84,.83,brass);
    });
    d('M-18 -1H18V2H-18Z',gold,ink,.8);
    ln(shine,.9,-16,-.6,16,-.6);
    d('M-24 -33Q-17 -28 -10 -30H10Q17 -28 24 -33L20 -26L13 -25H-13L-20 -26Z',blue,ink,1.3);
    ln(gold,2,-23,-32,-18,-29,18,-29,23,-32);
    ln(shine,.7,-18,-30,16,-30);
    for(const x of [-16,16])el(x,0,2.55,2.55,shine,ink,.85);
    jewel(0,-30,.78,gold);
  }
  function lantern(x,y,s){
    at(x,y,s,s,()=>{
      ln(ink,1,0,-12,0,7);
      ln(redHi,1.6,0,3,0,9);
      halo(0,0,10,'#ff9d536e');
      el(0,0,4.2,5,red,ink,1);
      el(-1,0,2.5,4,'#ff812f');
      ln(gold,1.3,-3,-4,3,-4);
      ln(gold,1.3,-3,4,3,4);
      ln(shine,1,-2,-2,-2,0);
    });
  }
  function hall(){
    d('M-34 -31H34V-7L14 5H-14L-34 -5Z',grad(-30,0,30,2,redHi,red,red,bark),ink,1.65);
    d('M-34 -29H34V-18L14 -13H-14L-34 -19Z','#10112a80',null);
    both(side=>{
      for(let i=0;i<3;i++) at(16+i*6,-i*2,1,1,()=>{
        d('M0 -13L5 -15V-7L0 -5Z','#ffd68a',ink,.9);
        ln(brass,.9,2.5,-14,2.5,-6);
        ln(brass,1,0,-9,4,-11);
      });
      for(const [x,y] of [[12,6],[33,-3]]){
        ln(ink,4.6,x,-22,x,y);
        ln(side<0?redHi:red,3,x,-22,x,y);
        for(const i of [-2,-16])ln(gold,1.5,x-2,y+i,x+2,y+i);
      }
    });
    d('M-9 5V-10Q0 -19 9 -10V5Z',grad(0,-12,0,6,'#110f21','#451e25','#c05632'),gold,1.3);
    d('M-8 5V-9L-5 -11V4Z M8 5V-10L5 -11V4Z',red,ink,.8);
    ln(redHi,.9,-6,-9,-6,3);
    ln(gold,1.2,-4,-2,-4,-1);
    ln(gold,1.2,4,-2,4,-1);
    d('M-11 -21H11V-14H-11Z',team.dark,gold,1.3);
    d('M-7 -18L-3 -19L0 -17L3 -19L7 -18L0 -15Z',team.col,null);
    at(0,-21,1,1,roof);
  }

  function drum(x,y,s) {
    at(x,y,s,s,()=>{
      d('M-9 1L-12 -13L-8 -19H9L12 -13L9 2H4L0 -2L-5 1Z',red,ink,1.3);
      el(0,-10,9.5,10,ivory,ink,1.5);
      el(0,-10,7.8,8.3,null,brass,1.3);
      el(0,-10,4.6,4.8,red);
    });
  }
  function rim(s,front=true){
    at(0,0,s,s,()=>{
      el(0,0,10,10,front?bark:tile,ink,2);
      el(0,0,8.5,8.5,null,front?gold:rock,1.4);
      for(let j=0;j<8;j++)at(0,0,1,1,()=>ln(front?brass:stone,1.5,0,-8,0,-2),j*PI/4);
      el(0,0,3.6,3.6,gold,ink,1);
      el(-.6,-.7,1.9,1.9,shine);
    });
  }
  function cloudBow(x,y,s){
    at(x,y,s,s,()=>{
      d('M-22 -4L-20 -10L-15 -6L-5 -4H5L15 -6L20 -10L22 -4Q14 3 6 2L0 4L-6 2Q-15 3 -22 -4Z',brass,ink,1.4);
      d('M-20 -7L-15 -5L-5 -3H6L15 -5L20 -7L16 -3L6 0H-6L-16 -3Z',gold,null);
      ln(shine,.85,-18,-5,-7,-2,4,-2,17,-5);
      for(const side of [-1,0,1])at(side*4,0,1,1,()=>{
        d('M-1 3V-11H1V3L3 4L0 11L-3 4Z',ivory,ink,.9);
        ln('#fffbe7',.9,0,4,0,8);
      });
      d('M-8 -6H8L6 0L0 3L-6 0Z',team.mid,ink,1.2);
      jewel(0,-2,.72);
    });
  }
  function emperor(rig){
    rig.part(0, 'bed', ()=>{
      at(0,0,1.72,1.60,terrace);
    });
    rig.wings(.16,()=>{
      at(60,-23,.74,.95,hall);
      at(59,-62,.54,.65,roof);
      flag(83,-7,1.36);
    });
    rig.part(0.32, 'raise', ()=>{
      at(0,-24,1.53,1.23,hall);
    });
    rig.part(0.46, 'drop', ()=>{
      at(0,-70,1.12,1.14,hall);
    });
    rig.part(0.62, 'fan', ()=>{
      both(()=>{
        d('M18 -92L31 -96V-71L25 -66L18 -69Z',team.mid,ink,1.6);
        d('M19 -90L30 -93L29 -75L23 -70L19 -74Z',team.col,null);
        jewel(24,-82,.86,gold);
        lantern(37,-82,.88);
      });
    }, {cy:-94});
    rig.part(0.83, 'drop', ()=>{
      d('M-12 -126L-18 -139L-6 -135L0 -147L6 -135L18 -139L12 -126Z',gold,ink,1.6);
      jewel(0,-135,1.10);
    }, {y:-5*rig.wave-9*rig.kick});
    rig.wings(0.26,()=>{
      d('M25 -26L72 -41L87 -30L89 2L33 19Z',stone,ink,1.8);
      d('M36 5L86 -10V1L36 16Z',rock,null);
      d('M31 -26L74 -39L88 -32L87 -20L34 -5Z',red,ink,1.3);
      for(let i=0;i<4;i++){
        const x=38+i*13,y=-16-i*4;
        ln(bark,4,x,y-9,x,y+8);
        ln(redHi,1.6,x-.9,y-8,x-.9,y+7);
        ln(gold,3,x-4,y+8,x+5,y+5);
      }
      at(62,-29,.73,.82,roof,-.18);
      lantern(42,-16,1.2);
    });
    rig.part(0.42, 'hoist', ()=>{
      at(0,-5,1.02,1.09,hall);
    });
    rig.part(0.68, 'drop', ()=>{
      both(()=>{
        flag(37,15,1.09);
        lantern(23,-14,.95);
        at(59,6,.68,.71,()=>{
          d('M-14 1H14L10 -14H-11Z',rock,ink,1.5);
          d('M-16 -32H16Q14 -17 10 -15L10 -10H6L4 -15H-4L-7 -10H-10L-10 -16Q-15 -19 -16 -32Z',brass,ink,1.9);
          d('M-13 -28L8 -28L6 -20L-11 -19Z',gold,null);
          both(()=>d('M10 -31V-40H15V-31',null,ink,2));
          ln(gold,3,-17,-32,17,-32);
          jewel(0,-25,.89);
        });
      });
    });
  }
  function farmhouse(rig){
    rig.part(0, 'bed', ()=>{
      at(0,0,.94,.77,()=>{
        d('M-53 -6L-7 -27L51 -8L53 8L9 27L-48 13Z',brass,ink,1.6);
        d('M-53 -9L-7 -30L51 -10L53 3L9 22L-49 9Z','#8f9043',ink,1.4);
        ln('#ffe493',3,-51,4,9,19,52,1);
        for(let i=0;i<6;i++){
          const x=-34+i*13,y=6+Math.min(i,5-i)*3;
          ln('#503d22',6,x-7,y-5,x+4,y-2);
          ln('#e1a645',4,x-7,y-7,x+4,y-4);
          for(let j=0;j<4;j++)ln(shine,1,x-7+j*3,y-8+j,x-6+j*3,y-11+j);
        }
      });
    });
    rig.part(0.21, 'west', ()=>{
      at(-12,-15,.71,.78,hall);
    });
    rig.part(0.38, 'raise', ()=>{
      d('M13 -7V-40H43V-8L34 -1H21Z','#cb8749',ink,1.6);
      for(let i=0;i<6;i++)ln('#80513d',1,17+i*4,-35,17+i*4,-7);
      for(const y of [-34,-21,-10]){
        ln(ink,4,14,y,25,y+3,37,y+2,43,y);
        ln(gold,1.65,14,y,25,y+3,37,y+2,43,y);
      }
    });
    rig.part(0.58, 'drop', ()=>{
      d('M6 -34L26 -60L30 -61L49 -35Q25 -26 6 -34Z',grad(12,-39,42,-48,shine,gold,brass),ink,1.7);
      for(let i=0;i<8;i++)ln('#6e422d87',1,26+i*.45,-55,12+i*4.3,-34);
      d('M14 -47L26 -69L31 -62L42 -46Q26 -40 14 -47Z',team.mid,ink,1.6);
      d('M15 -48L26 -67L28 -46Z',team.col,null);
      ln(gold,1.8,16,-46,26,-44,40,-47);
    });
    rig.part(0.72, 'grow', ()=>{
      flag(-41,0,-.91);lantern(2,-16,.72);
      for(let i=0;i<4;i++){
        const x=8+7*i,y=7-i*2;
        ln('#644626',1,x,y,x+1,y-8);
        ln(gold,2.7,x+1,y-4,x+2,y-9);
        ln(shine,1.2,x+1,y-6,x+1,y-10);
      }
    });
    rig.live(0.8, 'lock', ()=>{
      at(-20,0,1.18,1.18,()=>{
        rim(1);
        for(let i=0;i<6;i++)at(0,0,1,1,()=>d('M-2 8H2L4 12H-2Z',gold,ink,1),i*PI/3);
      });
    }, {cx:-20,a:rig.t*1.68+rig.open*PI});
  }
  function camp(rig){
    rig.part(0, 'bed', ()=>{
      at(0,0,1.33,1.14,terrace);
    });
    rig.wings(0.18,()=>{
      d('M6 -38L54 -59L71 -48L70 2L17 18Z',bark,ink,1.7);
      for(let i=0;i<7;i++){
        at(21+i*7,13-i*2.3,1,1,()=>{
          d('M-4 0V-39L0 -48L4 -39V0Z',grad(-4,0,4,0,'#eea459','#81432d'),ink,1.25);
          ln(gold,1,-1,-43,-1,-29);
        });
      }
      for(const y of [-20,-3])ln(ink,3.35,18,11+y,70,-6+y);
      at(48,-37,.58,.87,()=>{
        hall();
        lantern(24,-14,.97);
      });
      flag(61,-8,1.14);
      flag(34,-52,1);
    });
    rig.part(0.35, 'drop', ()=>{
      at(0,-5,.92,1.01,hall);
    });
    rig.part(0.54, 'swing', ()=>{
      both(()=>{
        drum(38,6,1.15);
        at(0,-49,1,1,()=>{
          d('M-3 19V-16L-6 -19L0 -36L6 -19L3 -16V19Z',ivory,ink,1.7);
          d('M0 -32L5 -19L0 -16Z',stone,null);
          ln(gold,2.6,-6,-14,6,-14);
          ln(blue,4,0,-11,0,16);
        },.91);
      });
    }, {cy:-10});
    rig.part(0.77, 'lock', ()=>{
      d('M-17 -56L0 -65L17 -56L14 -42L0 -32L-14 -42Z',team.dark,ink,2);
      d('M-14 -54L0 -62L14 -54L12 -44L0 -35L-12 -44Z',team.col,gold,2);
      d('M-10 -51L-2 -53L0 -59L3 -53L10 -51L3 -48L0 -40L-3 -48Z',tile,null);
      jewel(0,-50,.72,gold);
    }, {cy:-50,y:rig.wave*3-7*rig.kick});
  }
  function blossom(x,y,s){
    at(x,y,s,s,()=>{
      d('M-17 -4Q-20 -10 -14 -12Q-9 -20 -2 -15Q6 -20 12 -10Q22 -9 18 -2L22 4L15 3Q10 10 0 6Q-9 9 -14 4L-22 2Z','#993354',ink,1.3);
      d('M-16 -4Q-19 -10 -12 -11Q-6 -19 -2 -14Q4 -19 12 -10Q20 -10 17 1L9 -2L6 2L-1 -1L-3 3L-10 -3L-15 0Z','#f48599',null);
      d('M-16 -6Q-12 -12 -8 -9Q-5 -16 -2 -13Q4 -18 9 -11L0 -9L-3 -6L-9 -7Z','#ffe2cb',null);
      for(let i=0;i<20;i++){
        const x=14*sin(i*2.4),y=-5+7*cos(i*.61);
        el(x,y,1.25,1.1,i%3?'#ffccbb':'#f45471');
      }
    });
  }
  function garden(rig){
    rig.part(0, 'bed', ()=>{
      at(0,0,1.2,1.04,terrace);
    });
    rig.part(0.17, 'grow', ()=>{
      d('M-52 2Q-42 -23 -57 -64L-47 -53L-43 -97L-36 -74L-19 -97L-23 -77L13 -90L-19 -69L-33 -50L-34 -9Z','#6b3531',ink,1.8);
      ln('#dd9461',2.4,-49,-8,-43,-25,-45,-58,-37,-69);
    }, {cx:-44});
    rig.part(0.46, 'grow', ()=>{
      for(const v of [[-42,-94,1.24],[-25,-98,1.45],[2,-102,1.25],[17,-93,1.10],[-54,-74,1.03],[-31,-82,1.27],[-53,-51,.94]])blossom(...v);
    }, {cx:-43,cy:-63,a:rig.wave*.067-rig.kick*.14});
    rig.part(0.3, 'east', ()=>{
      at(16,-17,.82,1.1,hall);
    });
    rig.part(0.55, 'drop', ()=>{
      at(16,-60,.63,.82,roof);
      lantern(42,-36,1);
      d('M30 -57L38 -60V-42L34 -39L30 -42Z',team.col,ink,1.1);
      ln(gold,1.1,31,-55,37,-57);
      flag(49,4,1.2);
    });
    rig.part(0.24, 'fold', ()=>{
      d('M-56 -5L-35 -22H30L55 -8L23 3H-33Z',blue,ink,1.5);
      for(let j=0;j<4;j++)at(-38+j*23,-5+(j%2)*4,.64,.53,()=>{
        el(0,0,13,7,j%2?'#46a990':'#699647',ink,1.4);
        both(()=>d('M0 -3Q-6 -14 -15 -12Q-10 -1 0 -3Z','#f57e97',ink,1.15));
        d('M0 0Q-8 -8 0 -18Q8 -7 0 0Z','#ffe4d4',ink,1.1);
      });
    });
    rig.part(0.65, 'raise', ()=>{
      both(()=>{
        ln(ink,5,25,-1,25,-35);
        ln(redHi,3,25,-1,25,-35);
        lantern(24,-19,.92);
      });
    });
    rig.part(0.78, 'drop', ()=>{
      at(0,-32,.67,.52,roof);
      d('M-9 -35H9V-20L0 -14L-9 -20Z',team.mid,gold,1.3);
      d('M0 -18Q-7 -25 0 -33Q7 -25 0 -18Z',team.hi,null);
    });
  }

  function hull(){
    d('M-49 -12L-28 -7L15 -5L44 -14L50 -22L51 -12L38 6L14 14L-22 12L-39 4Z',grad(-29,-11,-17,14,'#e8a458','#b25832',bark),ink,2);
    ln(ink,2.2,-46,-7,-28,-2,15,0,47,-12);
    ln(gold,2,-40,0,-26,5,16,8,41,-2);
    ln(shine,1.1,-45,-9,-28,-4,15,-2,44,-11);
    for(let j=0;j<6;j++)el(-25+j*9,j<5?2+j*.3:2,1.95,1.95,shine,ink,.95);
    both(()=>{
      d('M11 -7L22 -9L21 6L16 11L10 5Z',team.mid,ink,1.3);
      d('M12 -6L20 -7L16 5Z',team.col,null);
    });
    d('M36 -4L38 -12L34 -23L41 -20L46 -30L49 -20L55 -18L55 -14L46 -12L43 -6Z',gold,ink,1.5);
    d('M41 -19L49 -17L45 -15Z',ink,null);
    el(45,-17,1.35,1,team.hi);
  }
  function dock(rig){
    rig.part(0, 'bed', ()=>{
      at(0,0,1.31,1.06,terrace);
    });
    rig.part(0.24, 'raise', ()=>{
      both(()=>{
        d('M38 -6L41 -96L54 -101L61 -14L67 -5L53 2Z',bark,ink,1.6);
        for(let j=0;j<4;j++){
          const y=-22*j-8;
          ln(brass,4,43,y,55,y-21,42,y-20,56,y);
          ln(gold,1,44,y-1,55,y-21,42,y-21);
        }
        ln(gold,2.6,40,-4,42,-93);
        d('M42 -74H54L55 -51L49 -43L42 -53Z',team.mid,ink,1.3);
        d('M43 -72H53L49 -51L43 -57Z',team.col,null);
        jewel(48,-64,.77,gold);
        d('M47 -93L12 -66L7 -71L43 -108Z',brass,ink,1.6);
        ln(gold,1.8,12,-74,39,-102);
        ln(ink,2,11,-69,11,-45);
        ln(ink,2,16,-72,16,-50);
        at(48,-96,.52,.56,roof);
        flag(54,0,1.06);
      });
    });
    rig.part(0.14, 'bed', ()=>{
      d('M-37 -14L-39 -44L37 -44L34 -17L18 -3H-19Z',rock,ink,1.6);
      for(let j=0;j<5;j++){
        const y=-15+j*7;
        ln(ink,8,-17,y,17,y);
        ln(brass,6,-17,y,17,y);
        ln(gold,1.8,-17,y-2,17,y-2);
      }
    });
    rig.part(0.42, 'fold', ()=>{
      both(()=>{
        d('M17 -36L30 -40L39 -7L32 6L20 3Z',red,ink,1.6);
        ln(gold,2,22,-30,25,2);
        ln(gold,2,30,-28,33,-3);
      });
    });
    rig.live(.57,'fan',()=>{
      both(()=>{
        const y=-47+rig.wave*7-10*rig.kick;
        ln(ink,2,48,-88,22,-73,22,y);
        ln(gold,1,47,-89,21,-74,21,y);
      });
    },{cy:-85});
    rig.part(0.65, 'hoist', ()=>{
      at(-4,-41,1.05,1.04,hull);
      at(-5,-50,.45,.55,hall);
      jewel(-5,-71,1.1);
    }, {cy:-42,y:rig.wave*7-10*rig.kick,a:rig.wave*.044});
  }
  function bastion(rig){
    rig.part(0, 'bed', ()=>{
      at(0,0,1,.8,terrace);
    });
    rig.part(0.16, 'raise', ()=>{
      d('M-34 4L-24 -63H24L34 4L16 12H-16Z',rock,ink,1.75);
      d('M-33 4L-23 -62H-9L-14 11Z',stone,null);
      d('M-14 11L-10 -54H10L16 11Z','#baaba1',null);
      for(let i=0;i<6;i++){
        const y=-41+i*9;
        ln('#30293691',1,-24-i,y-6,-13,y,13,y,24+i,y-6);
        ln('#3a333c9c',.98,i%2?-8:4,y,i%2?-8:4,y+9);
      }
    });
    rig.part(0.31, 'fold', ()=>{
      d('M-10 11V-4Q0 -18 10 -4V11Z',tile,ink,1.55);
      d('M-6 10V-3Q0 -11 6 -3V10Z',red,ink,1);
      ln(gold,1.3,0,-5,0,9);
    });
    rig.part(0.43, 'drop', ()=>{
      d('M-39 -57H39L35 -41L12 -32H-12L-35 -41Z',bark,ink,1.8);
      ln(gold,2,-36,-48,-12,-39,12,-39,36,-48);
    });
    rig.part(0.57, 'drop', ()=>{
      at(0,-55,.9,.91,hall);
      flag(-12,-82,-.94);
    });
    rig.part(0.74, 'fan', ()=>{
      both(()=>{
        d('M14 -41L27 -45L28 -9L20 -5L12 -10Z',team.mid,ink,1.5);
        d('M14 -38L26 -41L25 -19L21 -12L15 -17Z',team.col,null);
        jewel(20,-26,1.1,gold);
        lantern(30,-61,.8);
      });
      at(0,-52,1,1,()=>rim(1.22));
    }, {cy:-46});
  }
  function observatory(rig){
    rig.part(0, 'bed', ()=>{
      at(0,0,1.31,1.04,terrace);
    });
    rig.part(0.17, 'raise', ()=>{
      d('M-48 -8L-34 -42H34L48 -8L18 6H-18Z',grad(-41,0,41,0,ivory,stone,rock),ink,2);
      both(()=>{
        d('M16 4L17 -39L32 -38L42 -8L34 -4L27 -26L25 0Z',blue,ink,1.4);
        ln(gold,1.5,21,-1,21,-32,28,-33,37,-7);
        flag(48,-5,1.12);
      });
    });
    rig.part(0.32, 'fold', ()=>{
      d('M-14 6V-11L0 -27L14 -11V6Z',tile,ink,1.6);
      d('M-10 6V-10L0 -22L10 -10V6Z',grad(0,-21,0,5,tile,lapis,jade),gold,1.4);
      jewel(0,-7,1.25);
    });
    rig.part(0.46, 'drop', ()=>{
      d('M-53 -43L-27 -52H25L53 -43V-35L18 -23H-18L-53 -35Z',blue,ink,1.9);
      ln(gold,2.1,-52,-38,-18,-27,18,-27,53,-38);
      d('M-53 -43L-27 -52H25L53 -43L18 -32H-18Z',tile,gold,1.2);
    });
    rig.part(0.59, 'raise', ()=>{
      both(()=>{
        d('M0 -30Q19 -39 21 -55L28 -48L43 -72Q41 -45 23 -35Z',brass,ink,1.6);
        ln(gold,2,10,-34,22,-41,38,-61);
        lantern(36,-26,.76);
      });
    });
  }
  function armillary(x,y,s,t,rig){
    at(x,y,s,s,()=>{
      halo(0,0,46,'#77eef991');
      el(0,0,37,37,'#1019379e',ink,6);
      el(0,0,37,37,null,gold,3.5);
      el(0,0,32,32,null,shine,1.2);
      at(0,0,1,1,()=>{
        for(let i=0;i<16;i++)at(0,0,1,1,()=>{
          if(i%4===0)jewel(0,-37,1.05);
          else ln(shine,1.75,0,-38,0,-32);
        },i*PI/8);
      },t*.18);
      const latitude=rig?.engage(.16)??1,meridian=rig?.engage(.4)??1;
      at(0,0,.16+.84*latitude,1,()=>{
        el(0,0,22,34,null,brass,4.6);
        el(0,0,22,34,null,shine,2.25);
      },-t*.66);
      ln(ink,4,-17,40,17,-40);
      ln(gold,2.5,-17,40,17,-40);
      el(0,0,13,13,grad(-10,-9,8,9,shine,team.col,team.dark),ink,2);
      twinkle(-4,-4,8);
      at(0,0,.26+.74*meridian,1,()=>{
        el(0,0,44,12,null,brass,5);
        el(0,0,44,12,null,gold,2.4);
        el(44*cos(t),12*sin(t),5,5,shine,ink,1.8);
      },.42*sin(t*.72));
    });
  }
  // Ironworks. Meshed bronze gears turn above the mouth of the kiln.
  function gear(){
    for(let i=0;i<12;i++)at(0,0,1,1,()=>{
      d('M-5 -21L-4 -30L4 -30L5 -20Z',brass,ink,1.7);
      d('M-4 -22L-3 -29H3L2 -22Z',gold,null);
    },i*PI/6);
    el(0,0,24.5,24.5,tile,ink,2);
    el(0,0,21,21,null,gold,5);
    el(0,0,18,18,null,brass,2.6);
    for(let i=0;i<6;i++)at(0,0,1,1,()=>{
      d('M-4 1L-2 -17H3L5 1Z',brass,ink,1);
      ln(gold,2.4,0,-15,0,-4);
      el(0,-21,1.5,1.5,shine);
    },i*PI/3);
    el(0,0,10,10,brass,ink,1.8);
    el(0,0,7,7,team.col,shine,1.3);
    d('M-4 0L0 -5L4 0L0 5Z',team.dark,null);
  }
  function ironworks(rig){
    rig.part(0, 'bed', ()=>{
      at(0,0,1.34,1.13,terrace);
    });
    rig.part(0.14, 'raise', ()=>{
      both(()=>{
        d('M37 -14L41 -92L55 -87L63 -12Z',grad(39,-60,56,-60,stone,rock,tile),ink,2);
        for(let i=0;i<3;i++){
          const y=-89+i*19;
          d('M37 '+y+'l8 -5l15 5v8l-13 4l-10 -5Z',brass,ink,1.6);
          ln(gold,2.3,38,y,47,y+4,59,y);
        }
        d('M37 -91L45 -97L60 -91L48 -85Z',tile,ink,1.6);
        el(48,-91,8,2.6,redHi);
        at(46,-22,.58,.81,hall);
        d('M28 3L32 -41L59 -34L61 -5L46 5Z',grad(29,-31,58,2,redHi,red,bark),ink,1.9);
        ln(gold,2,30,-29,59,-21);
        for(let i=0;i<3;i++){
          const x=39+7*i,y=-21+i*2;
          ln(ink,5,x,y,x+1,y+11);ln('#ffbc54',2.3,x,y+1,x+1,y+8);
        }
        at(53,-40,.43,.61,roof,.12);
        d('M31 -50L42 -46L44 -25L35 -20L31 -27Z',team.col,ink,1.7);
        ln(shine,1,32,-46,42,-43);jewel(37,-33,.77,gold);
      });
    });
    rig.part(0.27, 'drop', ()=>{
      d('M-35 -4L-29 -70L-19 -84H19L29 -70L35 -4L16 6H-16Z',grad(-32,0,32,0,lapis,tile,blue,tile),ink,2.5);
      for(const y of [-36,-19,0])ln(brass,3.1,-33,y-5,-18,y+2,17,y+2,33,y-5);
    });
    rig.part(0.38, 'fold', ()=>{
      d('M-24 4L-20 -24L-9 -34H9L20 -24L24 4Z',grad(-18,0,20,0,gold,brass,stone),ink,2);
      d('M-17 4V-18L-7 -27H7L17 -18V4Z',grad(0,-27,0,4,bark,red,redHi),ink,2);
    });
    rig.part(0.54, 'drop', ()=>{
      at(0,-35,.77,.51,roof);
    });
    rig.part(0.72, 'grow', ()=>{
      both(()=>{flag(65,1,.67);lantern(27,-20,.8)});
    });
  }
  function windspire(rig){
    rig.part(0, 'bed', ()=>{
      at(0,1,1.17,1.12,terrace);
    });
    rig.part(0.14, 'raise', ()=>{
      d('M-42 -6L-33 -43H33L42 -6L14 5H-14Z',grad(-31,-20,38,-20,ivory,stone,rock),ink,2);
    });
    rig.wings(0.39,()=>{
      d('M14 4L17 -34L22 -32L20 2L29 -18L36 -20L34 -4Z',tile,ink,1.4);
      ln(gold,2,18,1,20,-26);
      d('M26 -19Q53 -42 43 -85L52 -75Q62 -41 40 -15Z',brass,ink,2);
      ln(gold,3,36,-20,47,-42,49,-58,46,-80);
      d('M48 -66L63 -70V-23L56 -30L50 -18Z',team.mid,ink,1.8);
      d('M51 -62L61 -67V-42L52 -33Z',team.col,null);
      ln(gold,2,46,-66,65,-71);
      jewel(56,-51,1.17,gold);
      lantern(55,-22,.73);
    });
    rig.part(0.31, 'raise', ()=>{
      d('M-13 6V-6L0 -16L13 -6V6Z',bark,ink,1.6);
      d('M-9 6V-5L0 -12L9 -5V6Z',blue,gold,1.4);jewel(0,-3,1.1);
    });
    rig.part(0.47, 'drop', ()=>{
      at(0,-23,1,.88,roof);
    });
    rig.part(0.54, 'hoist', ()=>{
      d('M-35 -43L-31 -65L31 -65L35 -43L12 -34H-12Z',red,ink,1.8);
      for(let i=-2;i<=2;i++){
        const y=-49-Math.abs(i)*3;
        ln(ink,6,i*12,y+3,i*12,y-12);ln(shine,2.5,i*12,y+2,i*12,y-10);
      }
    });
    rig.part(0.64, 'drop', ()=>{
      d('M-53 -61L-21 -69H21L53 -61V-56L16 -45H-16L-53 -56Z',blue,ink,1.8);
      ln(gold,2.6,-51,-58,-16,-48,16,-48,51,-58);
      d('M-53 -61L-21 -71H21L53 -61L16 -53H-16Z',lapis,ink,1.5);
      el(0,-61,25,6,tile,gold,1.6);
    });
    rig.part(0.73, 'raise', ()=>{
      ln(ink,8,0,-60,0,-94);ln(gold,4,0,-60,0,-94);
    });
  }
  function windwheel(){
    for(let i=0;i<5;i++)at(0,0,1,1,()=>{
      d('M-3 -1L-14 -20L-5 -32L7 -27L4 -16L1 -2Z',grad(-10,-25,4,-4,shine,team.col,team.mid),ink,1.65);
      d('M-12 -20L-5 -30L-3 -9Z',ivory,null);
      ln(gold,2.5,-4,-30,-2,-14,0,0);
      ln(ink,1.05,-10,-15,4,-18);
    },2*i*PI/5);
    el(0,0,8.5,8.5,brass,ink,2);
    jewel(0,0,1.15,shine);
  }
  function crate(){
    d('M-12 -8L-3 -12L12 -9V7L4 12L-12 8Z',brass,ink,1.8);
    d('M-12 -8L-3 -12L12 -9L4 -4L-12 -8L4 -4V12L-12 8Z','#d68f4c',ink,1.2);
    ln(shine,1.5,-10,-6,2,9);ln(shine,1.5,-10,5,1,-3);
    ln(team.col,2.6,-7,-10,8,-7,8,8);
    jewel(-4,2,.59,gold);
  }
  function freightYard(rig){
    rig.part(0, 'bed', ()=>{
      at(0,0,1.32,1,terrace);
    });
    rig.part(0.16, 'west', ()=>{
      d('M-53 -4V-56H19V-6L-8 5Z',grad(-52,-31,2,-22,brass,bark,tile),ink,2);
      for(let x=-49;x<-31;x+=5)ln(bark,1.4,x,-53,x,-5);
      d('M-31 1V-45H8V-1L-6 3Z',ink,ink,1.6);
      for(const x of [-28,4]){
        ln(red,5,x,-48,x,-2);ln(gold,1.4,x-1.5,-46,x-1.5,-4);
        ln(gold,2,x-3,-7,x+3,-7);
      }
    });
    rig.part(0.4, 'drop', ()=>{
      for(const [x,y] of [[-18,-10],[-2,-9],[-10,-25]])at(x,y,.72,.72,crate);
    });
    rig.part(0.54, 'drop', ()=>{
      at(-17,-49,.98,1.05,roof);
      d('M-35 -54L10 -54L6 -36L-30 -36Z',team.mid,ink,1.7);
      ln(team.col,2,-31,-51,7,-51,4,-39,-27,-39,-31,-51);
      el(-12,-45,8,8,gold,ink,1.3);d('M-15 -48H-9V-42H-15Z',bark,shine,1.2);
      flag(-49,-53,.93);lantern(-53,-39,.84);
    });
    rig.part(0.34, 'swing', ()=>{
      // Timber hoist with an articulated boom, above a two-wheeled freight wagon.
      ln(ink,10,19,2,24,-76,58,-85);ln(brass,6,19,2,24,-76,58,-85);
      ln(ink,7,21,-49,56,-83);ln(gold,3,21,-49,56,-83);
      ln(ink,5,34,-2,24,-34,9,3);ln(gold,2,34,-2,24,-34,9,3);
      ln(ink,2,23,-70,55,-78);
      at(22,-53,.79,.79,()=>rim(1));el(23,-74,5,5,gold,ink,1.8);
      ln(shine,1.6,23,-79,55,-87);jewel(21,-19,1.15);
    }, {cx:20,cy:0});
    rig.part(0.66, 'east', ()=>{
      for(const [x,y] of [[-50,-4],[-30,-6],[-40,-20],[46,4]])at(x,y,.91,.91,crate);
      d('M-61 -5L-21 -3L-11 4L-14 12L-59 6Z',team.mid,ink,1.7);
      ln(team.col,2.4,-60,-3,-22,-1,-12,4);ln(brass,4,-21,4,-5,13);
      for(const x of [-50,-23])at(x,x===-50?6:10,.91,.91,()=>rim(1));
    });
  }
  const architecture={base:emperor,house:farmhouse,barracks:camp,temple:garden,roost:dock,tower:bastion,relic:observatory,forge:ironworks,shrine:windspire,depot:freightYard};
  function doors(y,s,open){
    at(0,y,s,s,()=>{
      d('M-10 0V-16Q0 -25 10 -16V0Z',tile,ink,1.2);
      both(()=>at(10,0,1-.83*open,1,()=>{
        d('M0 0H-10V-20L0 -16Z',red,gold,1.25);
        for(let j=0;j<3;j++)ln(gold,1.2,-8,-3-j*5,-2,-3-j*5);
        el(-7,-8,1.7,1.7,shine);
      }));
    })
  }
  function machinery(type,t,rig){
    const lift=rig.open,gate=lift*(.56+.44*sin(t*1.75));
    if(type==='base'||type==='barracks'){
      doors(0,type==='base'?1.16:.94,gate);
      if(type==='base'){
        both(()=>at(58,-14,1,1,()=>{
          // Shrinking distance to the pivot raises the bronze gate weight.
          const y=-20*gate;
          ln(ink,2,0,-32,0,y);
          at(0,y,1,1,()=>{d('M-8 1L-4 -11H4L8 1Z',brass,ink,1.6);ln(gold,2,-9,0,9,0)});
        }));
      }else both(side=>{
        const angle=.35+side*.68*rig.wave;
        at(53,-17,1,1,()=>{
          ln(ink,4,0,0,-14,9);ln(gold,1.8,0,0,-14,9);el(-14,9,3.8,3.8,redHi,ink,1.6)
        },angle)
      });
    }else if(type==='temple'){
      at(-39,-24,1,1,()=>{
        ln(ink,5,0,11,0,-28);
        ln(brass,3,0,11,0,-28);
        at(0,-27,1,1,()=>{
          for(let j=0;j<5;j++)at(0,0,1,1,()=>{
            d('M0 0L-6 -9Q-4 -21 8 -17L6 -5Z',j%2?'#ff93a4':ivory,ink,1.3);
            ln(gold,1.3,0,0,2,-13)
          },j*PI*.4);
          jewel(0,0,.67,gold)
        },t*1.15+rig.open*PI)
      })
    }else if(type==='forge'){
      // Eccentric pins on the drive wheel move a pair of guided pistons.
      both(side=>{
        const a=t*.54+(side>0?0:PI),x=17*cos(a)*side,y=-69+17*sin(a);
        const plunger=-27+.52*(y+69);
        ln(ink,7,x,y,33,plunger);ln(brass,4,x,y,33,plunger);ln(gold,1.5,x,y,33,plunger);
        el(x,y,4,4,gold,ink,1.5);
        at(33,plunger,1,1,()=>{
          d('M-7 -4H7V9H-7Z',lapis,ink,2);
          ln(gold,2,-7,0,7,0);ln(gold,2,-7,6,7,6)
        });
      })
    }else if(type==='shrine'){
      both(side=>at(42,-65,1,1,()=>{
        ln(ink,4,0,0,0,32);ln(gold,1.6,0,0,0,32);
        at(0,28,.78,.78,()=>rim(1),side*t*2);
      },.24*rig.wave))
    }else if(type==='relic'){
      both(side=>{
        const a=t*.86+side*.6;
        at(49,-57,1,1,()=>{
          ln(ink,5,0,0,-11,-26);ln(gold,2.4,0,0,-11,-26);
          el(-11,-26,7,7,tile,gold,1.7);jewel(-11,-26,.81)
        },.24+sin(a)*.5*lift);
      })
    }
  }
  function building(e,t,colors,rig){
    team=colors;
    const base=e.type==='base',type=e.type;
    architecture[type](rig);
    rig.live(.81,'drop',()=>{
      if(type==='relic') armillary(0,-81,.99,t,rig);
      else if(type==='depot'){
        const y=-38+13*sin(t*1.85);
        at(55,-83,.82,.82,()=>rim(1),1.73*sin(t*1.85));
        ln(ink,3,55,-79,55,y-17);ln(gold,1.3,55,-79,55,y-17);
        at(55,y-17,1,1,()=>{
          ln(ink,1.8,-11,10,0,0,10,10);
          at(0,17,1,1,crate);
        },.09*sin(2.2*t));
      }
      else if(type==='tower') at(0,-54-rig.strike*5,1,1,()=>cloudBow(0,0,1.83),rig.wave*.24);
      else if(type==='roost') both(()=>at(48,-88,1,1,()=>rim(1.13),rig.wave*1.3-1.9*rig.kick));
      else if(type==='forge'){
        const cog=()=>sprite('cog'+e.team,32,32,32,gear);
        at(0,-69,1.06,1.06,cog,t*.54);
        at(-27,-44,.55,.55,cog,-t*1.08+.31);
        halo(0,-8,24,'#ff973291');
        for(let i=-1;i<=1;i++)at(i*8,3,1,.9+.3*sin(t*8+i*3),()=>{
          d('M-7 0Q-9 -9 -4 -14L-3 -6L2 -20Q1 -11 7 -8L6 0Z','#ffa326',null);
          d('M-5 0L1 -11L4 0Z',shine,null);
        });
        for(let i=0;i<6;i++){
          const u=(t*.87+i/6)%1;
          twinkle((i%2?48:-48)+4*sin(i+u*4),-91-24*u,2.6*(1-u),gold);
        }
      }else if(type==='shrine'){
        at(0,-85,.99,.99,()=>sprite('vane'+e.team,36,36,36,windwheel),-t*.94-rig.phase*6.2831853);
        both(side=>at(46,-79,.53,.53,()=>breeze(0,0,1.8,side*t*2.9)));
        twinkle(0,-85,3+sin(t*4));
      }else if(type==='temple'){
        for(let i=0;i<8;i++){
          const p=(t*.19+i/8)%1;
          at(-33+21*sin(i*3+p*4)+20*p,-96+p*90,1,1,()=>el(0,0,2.7,1.25,'#ffd3cf','#af4765',.55),t+i);
        }
      } else if(base) {
        twinkle(0,-137,2.8+2*sin(t*2));
        both(()=>twinkle(59,-11,2+1.5*cos(t*2)));
      }
    });
    rig.live(.86,'fold',()=>machinery(type,t,rig));
  }

  function boots(step,spread=5){
    for(const side of [-1,1]){
      const x=side*(spread+step*4),y=side*step<0?-3*Math.abs(step):0;
      ln(ink,6,side*4,-11,x,y-2,x+2.5,y-2);
      ln(blue,3,side*4,-11,x,y-4);
      ln(gold,1.5,x-2,y-5,x+2,y-5);
      ln(stone,1,x,y,x+3,y);
    }
  }
  function face(kind){
    d('M-10 -5Q-8 -12 3 -11Q10 -10 11 -3L11 3Q10 10 4 10L-4 9L-9 4Z',skin,ink,1.5);
    d('M-6 -4L9 -2L10 4L7 8L0 7L-5 4Z','#ffcf96',null);
    d('M-6 -4L10 -5L10 0L4 -1L-5 1L-4 6Z','#af554b80',null);
    el(-6,3,2.7,3.3,skin,ink,1);
    el(1,2,1.28,2.08,ink);
    el(8,1.58,1.06,1.86,ink);
    if(kind==='doctor'){
      ln(ink,.95,-2,0,1,1);
      ln(ink,.95,6.9,.4,9.2,-.4);
      ln('#b34c49',1.1,3,6,5,6);
      ln('#e78068',1.3,-3,4,-1,4);
    } else {
      ln(ink,1.6,-2,-.7,3,.4);
      ln(ink,1.65,7,-.1,9.7,-1.4);
    }
  }
  function engineer(){
    d('M-19 -11L-23 -31L-14 -37L-7 -33L-5 -15L-12 -9Z',brass,ink,1.5);
    d('M-22 -30L-15 -33L-12 -10L-19 -12Z','#ce8444',null);
    ln(ink,3.4,-20,-32,-22,-41);
    ln(gold,1.9,-20,-32,-22,-41);
    ln(ink,3.2,-16,-30,-14,-44);
    ln(ivory,1.45,-16,-30,-14,-44);
    ln(gold,2,-22,-27,-10,-29);
    at(-15,-21,1,1,()=>rim(.67));
    d('M-11 -22L-2 -27L8 -23L7 -13L12 -9L4 -6L-11 -9L-8 -15Z',team.mid,ink,1.5);
    d('M-10 -21L-4 -23L0 -9L-7 -11Z',team.col,null);
    ln(brass,3,-6,-24,6,-11);
    ln(ink,3.4,-8,-14,2,-12,8,-14);
    ln(gold,1.2,-8,-14,2,-12,8,-14);
    el(-7,-14,3.2,3.2,skin,ink,1.2);
    at(2,-30,.9,.94,()=>{
      face('worker');
      d('M-11 3L-14 -4L-4 -14H6L13 -3L9 -1L3 -5L-4 -1L-7 5Z',bark,ink,1.35);
      d('M-16 -1L-11 -8L-4 -15L10 -13L14 -7L17 -4Q0 -6 -16 2Z',team.mid,ink,1.4);
      d('M-13 -4L-4 -14L6 -13L-2 -8Z',team.col,null);
      ln(shine,1.3,-13,0,0,-4,15,-5);
      el(5,-9,4.7,4.3,brass,ink,1.2);
      el(5,-9,3.2,2.9,team.hi,ink,.9);
      ln(shine,1.75,3,-9,5,-11);
      d('M-4 5L10 4L8 11L-3 9Z',team.col,ink,1);
      ln(team.hi,.82,-2,6,5,5);
    });
  }
  function hammer(){
    ln(ink,4.4,0,8,0,-16);
    ln(brass,2.45,0,8,0,-16);
    d('M-9 -19L8 -18L11 -11L-9 -12Z',stone,ink,1.6);
    d('M-8 -18H7L8 -15L-8 -16Z',ivory,null);
    d('M-3 -20H2L3 -11L-3 -12Z',gold,ink,1);
    el(0,0,3.35,3.6,skin,ink,1.3);
  }
  function guardian(){
    brocade(-7,-24,.85);
    d('M-12 -26L0 -30L14 -23L10 -14L14 -7L3 -4L-12 -8Z',tile,ink,1.65);
    d('M1 -25L10 -23L7 -15L11 -9L2 -7Z',blue,null);
    for(let i=0;i<3;i++)ln(lapis,1.7,-5,-14+i*3,3,-12+i*3,10,-14+i*3);
    ln(gold,2,-10,-15,1,-13,11,-16);
    d('M4 -27L14 -27L20 -21L16 -15L8 -16Z',team.mid,ink,1.5);
    d('M5 -26L13 -26L18 -22L9 -21Z',team.col,null);
    ln(gold,1.5,8,-19,17,-20);
    at(0,-36,1,1,()=>{
      face('captain');
      d('M-1 -12Q0 -19 -10 -17L-8 -19Q-20 -19 -23 -10Q-22 -22 -12 -23Q-1 -26 4 -12Z',team.mid,ink,1.3);
      d('M-2 -17Q-10 -25 -20 -15Q-14 -24 -4 -21Z',team.hi,null);
      d('M-12 4L-11 -6Q-8 -15 1 -14Q11 -14 13 -4L10 -2L-3 -1L-5 6Z',blue,ink,1.55);
      d('M-10 -4Q-8 -12 -1 -12L-4 -6Z',lapis,null);
      ln(gold,1.8,-12,-2,1,-5,13,-4);
      d('M-9 -9L-9 -14L-1 -8L4 -13L9 -9L14 -12L10 -5L3 -3Z',gold,ink,1.05);
      jewel(3,-7,.72);
      d('M-7 3L3 6L11 2L9 9L3 12L-5 8Z',tile,ink,1);
      ln(gold,1,-2,6,4,8,8,6);
    });
  }
  function shield(){
    d('M-13 -15L-2 -20L11 -16L14 7L7 15L0 19L-13 12Z',grad(-12,-15,12,12,gold,ivory,brass),ink,1.8);
    d('M-10 -12L-2 -17L9 -13L11 6L7 11L0 15L-10 9Z',team.dark,ink,1.3);
    d('M-9 -11L-2 -15L8 -12L9 5L0 12L-9 8Z',team.col,null);
    d('M-7 -8L0 -5L7 -9L6 -3L2 3L7 0L4 8L0 11L-5 6L-7 1L-3 3Z',blue,ink,.9);
    jewel(0,-2,.95,gold);
    for(const x of [-11,11])el(x,-14,1.6,1.6,shine,brass,.7);
  }
  function blade(){
    ln(ink,4.2,0,6,0,-6);
    d('M-2 -4L-2 -20L3 -29L4 -16L2 -4Z',stone,ink,1.35);
    d('M-1 -6L-1 -19L2 -25L1 -7Z','#fffbef',null);
    ln(ink,4.2,-5,-5,5,-5);
    ln(gold,2.4,-5,-5,5,-5);
    el(0,0,3.1,3.4,blue,ink,1);
  }
  function marksman(){
    d('M-20 -25L-16 -10L-6 -13L-11 -30Z',bark,ink,1.5);
    for(let j=0;j<3;j++){
      const x=-18+j*3;
      ln(ink,2.45,x,-25,x-4,-38+j);
      ln(ivory,1.55,x-3,-34+j,x-4,-38+j);
    }
    ln(gold,1.8,-20,-21,-10,-24);
    brocade(-7,-22,.73);
    d('M-10 -23L2 -25L12 -20L9 -9L1 -5L-13 -9Z',team.mid,ink,1.5);
    d('M-10 -22L-4 -23L-6 -10L-11 -9Z',team.col,null);
    ln(gold,2,-11,-13,3,-10,10,-13);
    at(-1,-33,.99,.98,()=>{
      face('scout');
      el(-6,-12,4.8,5.1,ink);
      d('M-10 5Q-16 -12 -3 -12Q10 -15 12 -5L9 -3L6 -6L1 -2L1 -6L-5 0L-5 6Z',blue,ink,1.5);
      d('M-12 -7L4 -10L11 -8L12 -4L2 -6L-12 -2Z',team.col,ink,1);
      d('M-12 -3L-19 -5L-22 -12L-14 -9Z',team.hi,ink,1);
      ln(gold,1.6,-9,-12,-1,-13);
      d('M-3 3L13 2L9 10L-4 9Z',team.mid,ink,1.1);
      ln(team.hi,1.3,0,5,10,3);
    });
    d('M-16 -23L-11 -26L2 -23L-1 -17L-13 -16Z',lapis,ink,1.3);
    ln(gold,1.7,-14,-20,-6,-20,-2,-21);
  }
  function repeater(){
    d('M-16 -4L16 -5L22 1L6 3L-11 2L-16 6Z',brass,ink,1.5);
    ln(shine,1.3,-14,-3,19,-3);
    d('M-4 -3L-4 -11L7 -10L10 -4Z',brass,ink,1.1);
    for(let j=0;j<3;j++)ln(gold,1,-2+3*j,-9,0+3*j,-5);
    ln(ink,1.1,-12,0,9,-13,13,13,-12,0);
    d('M8 -14L13 -11L19 -2L18 6L13 14L11 9L15 2L14 -4Z',gold,ink,1.2);
    at(2,0,1,1,()=>rim(.55));
    ln(ink,1.7,8,-1,25,-1);
    d('M22 -4L29 -1L22 2Z',team.hi,ink,.85);
    el(-6,2,3,3.2,skin,ink,1);
    el(10,4,2.9,3.1,skin,ink,1);
  }

  function machine(){
    d('M-34 -12L-30 -28L-22 -39L8 -43L25 -28L30 -9L16 -7H-22Z',grad(-32,-27,32,-15,brass,'#b35e30',bark),ink,2);
    for(const y of [-25,-17])ln(gold,1.7,-27,y,23,y-2);
    d('M-27 -29L-16 -47L10 -45L19 -31Z',blue,ink,1.8);
    d('M-22 -29L-14 -44L5 -43L11 -31Z',lapis,null);
    for(let i=0;i<4;i++)ln(ink,2,-16+i*6,-32,-13+i*6,-40);
    ln(gold,1.5,-21,-29,-12,-43);
    ln(gold,1.5,16,-30,8,-43);
    ln(team.col,2.2,-26,-25,-7,-27);
    at(-7,-45,.61,.45,roof);
    d('M-14 -47L0 -50L-4 -40L-9 -36L-15 -41Z',team.col,ink,1.45);
    d('M-11 -45L-3 -47L-8 -40Z',team.dark,null);
    ln(shine,.95,-10,-45,-4,-46);
    d('M-11 -30L8 -32L11 -14L0 -7L-9 -14Z',team.mid,ink,1.7);
    d('M-9 -28L6 -29L7 -17L0 -11L-7 -16Z',team.col,null);
    jewel(-1,-21,.92,gold);
    ln(ink,3,-24,-43,-24,-66);
    d('M-24 -65L-37 -62L-33 -58L-39 -54L-24 -55Z',team.col,ink,1.35);
    ln(team.hi,1.2,-25,-63,-33,-62);
    at(-23,-29,1,1,()=>rim(.69));
  }
  function lion(){
    d('M-14 -12L-4 -7L5 -10L14 -4L11 0L17 8L6 13L1 17L-5 12L-16 14L-12 6L-18 -2L-10 -1Z',grad(-9,-12,9,14,shine,gold,brass),ink,1.7);
    d('M-11 -7L2 -4L11 -6L8 -2L12 2L6 9L-4 5L-3 2L-8 3Z',bark,ink,1);
    d('M-6 -3L3 -1L0 2L-4 1Z M5 -2L11 -4L9 1L6 1Z',team.hi,null);
    d('M-12 -9L-4 -4L5 -7L10 -5L3 -4L0 -2L-7 -3Z',gold,null);
    ln(shine,.8,-7,-6,-4,-5,0,-6);
    d('M-3 4L10 4L16 8L12 12L4 12Z',gold,ink,1.35);
    d('M6 6L14 6L12 9L8 9Z',ink,null);
    d('M-3 8L1 15L4 9Z M9 11L12 15L13 10Z',ivory,ink,1);
    el(-10,4,4.3,4.5,team.col,ink,1.3);
    el(-10,5,2,2,gold);
  }
  function medic(){
    d('M-8 -36Q-18 -34 -20 -19L-24 -21L-18 -15L-18 -8L-10 -12L-5 -32Z',tile,ink,1.35);
    d('M-5 -28Q-16 -25 -11 -17L-19 -2L-9 -5L-1 0L16 -4Q6 -10 8 -24Z',team.mid,ink,1.6);
    d('M-4 -25L6 -23L2 -17Q1 -10 11 -4L-2 -2L-9 -6Z',ivory,ink,.9);
    d('M-7 -25L4 -19L8 -25L4 -17L-4 -20Z',team.col,ink,.7);
    ln(brass,2.6,-7,-16,0,-14,9,-17);
    ln(gold,1.4,-7,-17,0,-15,9,-18);
    ln('#ba685d',.95,-9,-5,-1,-2,10,-5);
    d('M-5 -15L-1 -12L-6 -6L-3 -10L-8 -8Z',redHi,null);
    d('M-6 -25Q-17 -26 -19 -15L-14 -8L-7 -10L-1 -16Z',team.col,ink,1.4);
    d('M-13 -23L-16 -16L-12 -11L-9 -13Z',team.hi,null);
    ln(shine,1.1,-15,-12,-9,-10,-6,-13);
    at(0,-36,.98,1,()=>{
      face('doctor');
      el(-7,-12,5.6,6.4,tile,ink);
      el(6,-12,4.6,4.4,blue,ink);
      d('M-11 8Q-16 -12 -4 -12Q10 -15 12 -2L7 -6L4 -4L5 -8L-1 -4L-4 -1L-6 8L-8 1Z',tile,ink,1.55);
      d('M-11 -2Q-11 -10 -4 -10L-7 -5ZM0 -10L6 -10L1 -8Z',lapis,null);
      ln(gold,1.25,-16,-15,-7,-10,-4,-7);
      ln(gold,1.2,-9,-6,-10,5);
      el(-10,6,1.4,2.3,shine);
      at(-9,-9,.44,.44,()=>blossom(0,0,.67));
      el(-11,-10,1.8,1.5,gold);
    });
  }
  function scroll(){
    d('M-8 -4Q0 0 9 -8L11 6L-4 10L-7 5Z',ivory,ink,1.2);
    ln(ink,4.2,-8,-6,-5,10);
    ln(gold,2.3,-8,-6,-5,10);
    ln(ink,4.2,9,-9,11,7);
    ln(gold,2.3,9,-9,11,7);
    for(let i=0;i<3;i++)ln(brass,.9,-4+i*4,0-i,-2+i*4,5-i);
    el(10,5,2.8,3.1,skin,ink,1);
    el(-6,8,2.9,3.1,skin,ink,1);
  }
  function astronomer(){
    el(-3,-48,17,17,'#1424396b',gold,1.4);
    d('M-8 -34Q-18 -33 -27 -3L-16 -7L-22 1L-4 -4L6 -1L20 -4L11 -22Q18 -27 8 -33Z',grad(-21,-19,15,-17,lapis,blue,tile),ink,1.8);
    d('M-5 -35L7 -32L3 -19L12 -4L0 -5L-10 -9L-5 -22Z',ivory,ink,1.15);
    d('M-5 -30L2 -24L5 -33L8 -30L3 -20L12 -6L4 -8L-4 -24Z',team.col,ink,.9);
    ln(gold,1.45,-23,-6,-12,-10,-5,-25);
    d('M-17 -7L-10 -8L-5 -21L-5 -13L-2 -9L-10 -5Z',team.mid,null);
    d('M7 -18L11 -20L16 -7L11 -6Z',lapis,null);
    ln(gold,1.3,6,-13,11,-5,18,-5);
    ln('#fff4c1',.75,11,-16,14,-13,13,-9,16,-7);
    for(const [x,y] of [[11,-16],[14,-13],[13,-9],[16,-7]])el(x,y,.9,.9,shine);
    ln(gold,2.6,-7,-20,1,-18,9,-22);
    d('M-6 -28Q-20 -37 -24 -21L-21 -11L-11 -15L-6 -20L1 -23Z',team.mid,ink,1.35);
    d('M-12 -30L-21 -23L-15 -16L-10 -18Z',team.col,null);
    twinkle(-16,-23,3);
    at(-4,-42,.97,1,()=>{
      face('sage');
      d('M-9 -3Q-15 10 -12 18L-6 13L-5 -1Z M-3 5L4 7L10 4Q7 19 -1 24L1 17L-4 20Z','#fff4da',ink,1);
      d('M-10 2L-11 14L-8 10Z M-3 8L-2 15L3 10L-1 19L5 14L9 6L3 8Z','#a3b2c1',null);
      ln(ivory,1.4,-4,0,3,1);
      ln(ivory,1.4,6.5,.5,10,-.5);
      d('M-9 -1L-14 -18L-2 -22L9 -18L10 -4L0 -1Z',blue,ink,1.6);
      ln(gold,1.6,-9,-3,-1,-5,10,-6);
      d('M-22 -16L0 -26L19 -21L16 -16L-8 -10Z',tile,ink,1.45);
      d('M-14 -16L0 -23L12 -20L-6 -14Z',team.mid,null);
      ln(shine,.82,-11,-16,-3,-20,5,-19,-4,-16);
      ln(gold,1.5,-20,-15,-8,-12,18,-20);
      ln(gold,1,17,-19,18,-6);
      ln(gold,1,-20,-14,-20,-4);
      for(const x of [-20,17]){
        el(x,-6,1.55,1.75,gold,ink,.6);
        d('M'+x+' -5l-2 6h4Z',team.col,ink,.8);
      }
      jewel(0,-9,.82);
    });
    ln(blue,6,9,-26,17,-24);
    ln(gold,2,14,-27,14,-21);
    ln(skin,3.4,17,-25,23,-24);
  }
  function junk(){
    ln(ink,3,-9,-1,-9,-42);
    ln(gold,1.2,-10,-3,-10,-41);
    d('M-8 -40L18 -35Q33 -25 28 -7L-8 -3Z',grad(0,-40,7,-8,team.hi,team.col,team.mid),ink,1.55);
    d('M-8 -39L10 -34L22 -29L2 -34L1 -28L-4 -29L-4 -36Z',shine,null);
    d('M-11 -37Q-34 -32 -35 -11L-11 -6Z',grad(-19,-37,-19,-7,ivory,gold,brass),ink,1.5);
    for(let i=0;i<4;i++){
      ln('#714133',1.4,-8,-37+i*8,17+i*3,-33+i*7);
      ln('#7e4028',1.2,-12,-32+i*7,-25-i*3,-29+i*5);
    }
    d('M6 -31L14 -20L8 -10L0 -19Z',blue,gold,1.1);
    twinkle(7,-20,5);
    d('M17 -11Q20 -19 16 -21L23 -18L24 -25L27 -13Z',team.hi,null);
    ln(gold,.84,0,-37,17,-34,23,-28,28,-14);
    ln(ivory,.86,0,-6,27,-9);
    at(-16,-5,.39,.39,hall);
    at(-17,-19,.3,.31,roof);
    at(-4,5,.99,1,hull);
    ln(gold,1.4,-31,12,-22,19,-3,22,16,19,29,12);
    jewel(-3,21,.77);
    both(()=>{
      lantern(29,20,.56);
      el(21,17,4,3.2,team.hi,ink,1);
      halo(21,21,10,team.col+'87');
      d('M17 19Q21 34 25 19Q21 22 17 19Z',team.hi+'aa',null);
    });
  }
  function breeze(x,y,s,a){
    at(x,y,s,s,()=>{
      for(let i=0;i<4;i++)at(0,0,1,1,()=>{
        d('M0 -1L-2 -8L1 -13L4 -8L2 -5Z',ivory,ink,1.1);
        ln(gold,.9,0,-1,1,-10);
      },i*PI/2);
      el(0,0,3.4,3.4,brass,ink);
      el(-.5,-.5,1.6,1.6,shine);
    },a);
  }

  function horse(){
    d('M-21 -29Q-14 -38 -3 -33Q14 -31 16 -44Q22 -50 26 -43L23 -22Q19 -14 13 -13L-7 -13Q-24 -8 -21 -29Z',grad(-12,-31,-10,-12,'#ffffef',ivory,stone),ink,1.7);
    d('M8 -32L14 -31L17 -46L10 -39L11 -42L6 -35Z',stone,ink,1.1);
    d('M-18 -30L6 -31L15 -23L9 -14L-4 -11L-16 -17Z',team.mid,ink,1.45);
    d('M-16 -26L5 -28L12 -23L6 -17L-3 -14L-13 -18Z',team.col,null);
    ln(team.hi,1.6,-14,-21,-7,-18,6,-21);
    ln(gold,1.6,-15,-18,-5,-13,5,-15,12,-20);
    d('M16 -39L16 -50L22 -46L27 -50L27 -43L36 -34Q38 -29 32 -27L23 -31L20 -24L11 -29Z','#fffae9',ink,1.5);
    d('M15 -40L17 -47L19 -43L14 -32L19 -28L18 -25L11 -30Z','#91a0b3',null);
    d('M15 -41L8 -39L12 -45L19 -47L16 -44L9 -42Z',ivory,ink,.95);
    d('M20 -44L30 -40L24 -42L21 -38L17 -31Z',stone,null);
    el(27,-38,1.54,1.46,ink);
    ln(brass,2,20,-45,22,-35,31,-29);
    ln(ink,1.5,28,-30,33,-35);
    ln(ink,1.35,29,-29,15,-23,4,-33);
    jewel(23,-37,.63);
    d('M27 -30L32 -34L36 -31L33 -27Z',rock,ink,.85);
    d('M-14 -30L-7 -41L5 -40L8 -33L4 -23L2 -17L-5 -18L-3 -28Z',blue,ink,1.2);
    d('M-1 -30L5 -29L4 -25L1 -21L-1 -23Z',lapis,null);
    ln(gold,1.8,-3,-22,3,-21);
    at(-4,-48,.8,.78,()=>{
      face('rider');
      d('M-5 -10Q-13 -10 -20 -18L-17 -11L-23 -12Q-16 -3 -7 -6Z',team.col,ink,1.25);
      ln(shine,.95,-16,-12,-8,-9);
      d('M-12 1L-9 -7Q-2 -13 6 -10L13 -5L5 -5L-3 1L-9 9Z',tile,ink,1.5);
      d('M-11 -5L10 -9L13 -5L-8 -1Z',team.col,ink,1.1);
      d('M-7 -8L-14 -15L-2 -13L6 -10Z',gold,ink,1.1);
      d('M-9 7L9 6L6 12L-6 12Z',team.mid,ink,1.25);
    });
    d('M-15 -39L-10 -43L-3 -39L-4 -34L-10 -32L-15 -35Z',team.mid,ink,1.2);
    ln(team.hi,1.45,-14,-39,-10,-41,-4,-39);
    ln(gold,1.35,-10,-34,-2,-31,4,-34);
    d('M-13 -39L-8 -41L3 -36L1 -30L-12 -34Z',blue,ink,1.4);
    ln(team.col,2.8,-11,-38,-4,-36);
  }
  function horseLegs(step,side){
    for(const x of [-15,13]){
      const fore=x>0,dx=step*side*(fore?1:-1),lift=Math.max(0,dx)*5.2;
      const knee=x+dx*6+(fore?2:-3)+side*2,hoof=knee+dx*4+(fore?-2:4)+side*1.5;
      const y=-2-lift;
      ln(ink,6.7,x,-20,knee,-10-lift*.7,hoof,y);
      ln(side===1?ivory:stone,3.7,x,-20,knee,-10-lift*.7,hoof,y);
      ln(ink,3.8,hoof,y,hoof+2.3,y);
      ln(gold,1.4,hoof-2,y-4,hoof+2,y-4);
    }
  }
  function rider(p,key){
    const {step,swing,bob}=p;
    at(-19,-28,1,1,()=>{
      d('M3 1Q-3 -5 -12 -3L-18 7L-21 15L-14 11L-20 18Q-9 17 -7 12Q-3 3 0 3Z',ivory,ink,1.4);
      ln(stone,1.4,-3,2,-10,2,-15,10);
    },step*.32+.1*bob);
    horseLegs(step,-1);
    at(-8,-40,.98,.87,()=>brocade(0,0,.97),step*.15);
    sprite(key,40,68,6,horse,3);
    horseLegs(step,1);
    at(2,-33,1,1,()=>{
      ln(ink,4.5,-21,9,24,-14);
      ln(brass,2.2,-21,9,24,-14);
      d('M22 -15L36 -21L26 -11L21 -11Z','#f9fdff',ink,1.3);
      d('M19 -13L24 -13L17 -6L12 -6L16 -9L9 -8Z',redHi,ink,.9);
      el(0,-1,3.4,3.4,skin,ink,1.25);
    },-.49+.99*swing);
  }
  function veteran(){
    d('M-10 -35L4 -32Q1 -7 -9 -3L-16 -9L-32 -5L-25 -21L-29 -18Z',grad(-16,-35,-15,-4,bark,red,redHi),ink,1.6);
    ln(gold,1.5,-29,-8,-18,-14,-13,-23);
    d('M-14 -33L7 -35L14 -27L9 -17L15 -8L3 -4L-13 -8L-9 -18Z',tile,ink,2);
    for(let i=0;i<4;i++){
      const y=-24+i*5;
      ln(lapis,3,-10,y,1,y+3,11,y-1);
      ln(gold,1.1,-11,y+1,1,y+4,11,y);
    }
    d('M-7 -18L1 -15L7 -17L5 -4L1 -1L-5 -5Z',team.col,ink,1.4);
    d('M-9 -25L-12 -43Q-7 -52 4 -50Q16 -48 15 -38L11 -30L6 -23Z',blue,ink,2);
    d('M-4 -36L5 -40L14 -38L12 -31L8 -26L-1 -28Z',ink,null);
    ln(team.hi,2,-1,-35,4,-33);ln(team.hi,2,9,-34,12,-35);
    d('M-2 -32L5 -30L12 -32L10 -26L5 -23L0 -26Z',brass,ink,1.3);
    ln(gold,1.3,2,-30,5,-27,11,-30);
    d('M-14 -35L-11 -50L-4 -55L6 -55L15 -48L18 -37L4 -40Z',grad(-12,-46,15,-43,lapis,tile,blue),ink,1.7);
    d('M-10 -41L-17 -57L-8 -50L1 -46L4 -57L9 -47L19 -54L13 -42L6 -38Z',gold,ink,1.3);
    ln(shine,1.25,-14,-53,-8,-46,4,-41,13,-45,17,-51);
    jewel(5,-44,.81);
    d('M0 -54Q-8 -62 -21 -53L-17 -58L-29 -54Q-18 -71 -1 -63L4 -55Z',red,ink,1.6);
    d('M0 -57Q-6 -65 -21 -58Q-13 -67 -3 -62Z',redHi,null);
    d('M-5 -30L-16 -34L-24 -24L-18 -22L-21 -15L-7 -19Z',blue,ink,1.6);
    d('M-6 -31L-16 -34L-23 -26L-12 -23Z',team.col,ink,1.3);
    ln(gold,1.8,-21,-23,-13,-21,-9,-24);
    jewel(-14,-28,.7,gold);
  }
  function moonGlaive(){
    ln(ink,5.5,0,17,0,-22);ln(bark,3,0,17,0,-22);ln(gold,1.3,-1,17,-1,-22);
    d('M-2 -18L-4 -43L-1 -55L4 -48L6 -34L4 -18Z',grad(-4,-35,5,-34,stone,'#f4ffff',jade),ink,1.7);
    d('M-1 -50L2 -45L3 -19L-1 -31Z',lapis,null);
    d('M-8 -23L-3 -20L0 -24L4 -20L9 -24L6 -16L-6 -16Z',gold,ink,1.35);
    jewel(0,-19,.7);
    for(const y of [-8,5]){el(0,y,3.5,3.7,blue,ink,1.3);ln(gold,1.4,-2,y+1,2,y+1)}
    el(0,16,2.7,2.7,gold,ink,1.2);
  }
  function sentinel({swing,step,bob},key){
    boots(step,8);
    at(-4+swing*3,.6*bob,1,1,()=>sprite(key,35,69,3,veteran,3));
    ln(ink,8,-14,-19,-8,-14,4+swing*4,-15);
    ln(lapis,5,-14,-19,-8,-14,4+swing*4,-15);
    at(8+swing*4,-17+step,1,1,()=>sprite(key+'-blade',12,58,22,moonGlaive,3),.38+.96*swing);
  }
  function chassis(){
    both(()=>{
      d('M12 -49L15 -73L30 -83L29 -68L39 -73L33 -49Z',gold,ink,2);
      d('M17 -54L18 -71L27 -78L24 -65L34 -69L24 -50Z',team.col,ink,1.4);
    });
    d('M-19 -54L-12 -72L-20 -83L-5 -78L4 -89L13 -79L28 -82L20 -72L23 -54Z',grad(-13,-73,15,-60,brass,gold,brass),ink,2.1);
    d('M-11 -68L2 -61L19 -67L13 -54L-2 -52Z',tile,ink,1.4);
    ln(team.hi,3,-7,-65,1,-61);ln(team.hi,3,8,-61,16,-65);
    d('M-16 -76L-6 -70L3 -73L13 -70L22 -76L14 -68L3 -64L-8 -68Z',shine,ink,1.5);
    jewel(4,-74,1.09);
    d('M-28 -52L-17 -62L4 -53L22 -59L30 -49L18 -24L0 -16L-19 -22Z',grad(-24,-46,19,-32,lapis,tile,blue),ink,2);
    both(()=>{
      for(let i=0;i<3;i++)ln(gold,2,6,-26-i*5,17,-31-i*5,24,-39-i*5);
      d('M12 -59L27 -67L43 -52L32 -43L22 -44Z',brass,ink,1.7);
      d('M15 -58L27 -64L39 -53L29 -50L23 -52Z',gold,ink,1.2);
      d('M17 -57L27 -62L34 -55L26 -53Z',team.col,ink,1.4);
    });
    el(1,-41,14.5,14.5,brass,ink,2);el(1,-41,12,12,tile,gold,2);
    el(1,-41,8,8,team.col,ink,2);jewel(1,-41,1,shine);
    d('M-15 -26L1 -20L17 -26L14 -16L1 -10L-13 -16Z',team.mid,ink,1.8);
    ln(gold,2,-13,-23,1,-17,15,-23);
  }
  function gauntlet(){
    el(0,0,10,10,tile,ink,2);
    d('M-11 -2L-5 -8L7 -9L13 0L11 18L6 25L-9 22L-14 11Z',grad(-10,0,11,12,shine,gold,brass),ink,2);
    d('M-11 0L-3 -5L8 -6L11 0L-3 5Z',team.col,ink,1.5);
    ln(bark,2,-10,6,-2,10,10,5);ln(bark,2,-9,11,-1,15,10,10);
    for(let i=-1;i<=1;i++)at(7*i,21,1,1,()=>{
      d('M-4 -4L2 -6L4 3L2 8H-4L-5 3Z',blue,ink,1.65);
      ln(shine,1.45,-3,-2,1,-3,2,1);
    });
  }
  function automaton({step,bob,swing},key,t){
    both(side=>{
      at(14+step*6,-16-Math.max(0,-step*side)*5,1,1,()=>{
        d('M-9 -9L9 -11L11 7L16 15L-11 16Z',brass,ink,2);
        d('M-12 -6L4 -10L10 -6L9 6L-6 12L-12 4Z',blue,ink,1.65);
        ln(gold,2,-9,-3,1,1,8,-4);ln(team.col,3,-8,2,1,6,7,2);
        ln(shine,1.7,-10,13,12,12);
      });
    });
    at(swing*3,bob,1,1,()=>sprite(key,46,93,2,chassis,2.5));
    halo(1+swing*3,-41+bob,12+swing*7,team.col+'99');twinkle(1+swing*3,-41+bob,3+sin(t*5));
    both(side=>{
      const hit=side===1?swing:0;
      at(31-side*step*1.7,-42+bob+side*2,1,1,()=>sprite(key+'arm',17,12,33,gauntlet,2.5),-.19+step*.17*side-hit*1.25);
    });
  }
  function swallow(){
    d('M-36 -29L-9 -25L4 -31L34 -26L22 -14L27 -5L16 1L10 18L-2 8L-13 19L-18 2L-31 -4L-24 -13Z',grad(-2,-31,4,9,shine,ivory,brass),ink,2);
    both(()=>{
      d('M4 -25L32 -26L21 -16L13 -14L21 -9L10 5L2 2Z',team.col,ink,1.5);
      d('M8 -22L25 -24L18 -17L10 -19L15 -11L19 -10L10 -3Z',team.mid,null);
      ln(ink,1.3,0,-6,31,-26);ln(brass,1.3,0,-6,14,14);
      jewel(15,-12,.7,shine);
    });
    d('M-7 -25L0 -34L8 -28L7 -17L0 -9L-8 -13Z',blue,ink,1.6);
    jewel(0,-23,1.28,gold);
    ln(ink,2,-10,-9,-2,16,11,7,19,-15);
    d('M-10 5L2 0L12 6L11 14L0 20L-9 13Z',team.mid,ink,1.5);
    ln(gold,2,-8,9,1,13,11,7);
    at(3,-3,.88,.88,()=>{
      face('scout');
      d('M-12 3L-13 -10L1 -16L13 -9L15 -1L2 -3L-6 -1L-7 6Z',blue,ink,1.6);
      ln(gold,2,-13,-3,1,-7,11,-6);
      for(const x of [0,9]){
        el(x,0,5,4.5,team.dark,brass,1.75);ln(team.hi,1.75,x-3,0,x,-2);
      }
    });
  }
  function scoutKite({swing,bob},key,t){
    at(0,-55,1,1,()=>{
      for(const x of [-14,10]){
        at(x,14,1,1,()=>{
          d('M0 -4Q-4 11 -21 14L-14 16L-18 22Q1 17 4 -4Z',team.col,ink,1.5);
          ln(shine,1,-11,15,-4,10,1,2);
        },.23*sin(t*6+x));
      }
      sprite(key,39,37,24,swallow,3);
      breeze(-12,10,.65,t*10);
      if(swing>.2)twinkle(15,2,swing*7,shine);
    },.08*bob-.22*swing);
  }
  function gangway(){
    d('M-50 -21L-28 -11H18L37 -18L28 12L8 23L-22 20L-40 7Z',grad(-27,-12,13,19,lapis,blue,tile),ink,2);
    ln(gold,2.7,-44,-9,-30,4,-5,12,19,6,29,-3);
    ln(shine,1.55,-34,6,-17,14,7,17,23,11);
    for(let j=0;j<6;j++)el(-27+j*8,-5+5*sin(j*.63),2.3,2.3,team.hi,ink,1.3);
    at(-5,-12,.49,.47,hall);
    at(-5,-34,.39,.41,roof);
    brocade(-8,-42,1.1);
    d('M9 18L20 5L17 -15L8 -25L22 -23L17 -35L32 -23L39 -26L42 -12L31 -5L30 10Z',gold,ink,1.9);
    d('M15 12L24 2L22 -14L30 -19L29 -1L24 8Z',team.mid,ink,1.4);
    ln(shine,1.4,24,-11,25,-3,20,7);
    d('M25 -9L15 -21L26 -18L31 -24L36 -20L39 -13L50 -9L51 -2L45 2L34 -2L31 4L24 2Z',grad(30,-24,39,2,shine,gold,brass),ink,1.8);
    d('M24 -16L34 -14L38 -10L32 -8L27 -10Z',ink,null);
    el(32,-11,2.7,1.4,team.hi);
    d('M34 -3L50 -5L48 1L41 4Z',bark,ink,1.4);
    d('M39 -3L43 -4L40 3ZM46 -4L49 -5L47 0Z',shine,ink,.7);
    ln(ink,2.6,43,-8,47,-7);
    d('M23 -19L14 -35L23 -30L19 -44L25 -40L27 -32L36 -38L34 -29L29 -20Z',gold,ink,1.6);
    ln(shine,1.25,24,-38,28,-29,33,-34);
    jewel(4,15,1.22);
    both(()=>lantern(13,22,.73));
  }
  function dragonPanel(){
    d('M2 3L-13 -21L-30 -30L-51 -29L-36 -22L-47 -18L-31 -12L-39 -5L-18 4Z',grad(-26,-30,-14,2,shine,gold,brass),ink,2);
    d('M0 1L-15 -18L-30 -26L-42 -27L-23 -15L-40 -17L-20 -9L-32 -6L-17 0Z',team.col,ink,1.3);
    ln(team.hi,1.8,-35,-25,-19,-17,-6,-3);
    el(-2,1,7,7,tile,gold,1.75);jewel(-2,1,.76);
  }
  function dragonship({bob,swing},key,t){
    const panel=()=>sprite(key+'fin',54,34,11,dragonPanel,2.5);
    at(0,-57,1,1,()=>{
      at(9,-18,.91,1,panel,.42+.15*bob);
      sprite(key,54,55,32,gangway,2.5);
      at(-2,4,.91,1,panel,-.62+.26*sin(t*3));
      halo(41,2,7+swing*15,'#ff883789');
      if(swing>.2)twinkle(46,2,swing*9);
      for(let j=0;j<3;j++)twinkle(-31-j*8,14+6*sin(t*3+j),2.7+sin(t*4+j),team.hi);
    },.027*bob+.14*swing);
  }
  function unit(e,t,colors,p){
    team=colors;
    const {step,swing,work,bob}=p;
    const key='humanU'+e.team+e.type;
    const torso=(draw)=>sprite(key,38,73,6,draw,3);
    const item=(draw)=>sprite(key+'-item',33,33,24,draw,3);
    switch(e.type){
      case 'warden':sentinel(p,key);break;
      case 'titan':automaton(p,key,t);break;
      case 'seeker':scoutKite(p,key,t);break;
      case 'avatar':dragonship(p,key,t);break;
      case 'worker':
        boots(step,4.4);
        at(work*1.9,.5*bob,1,1,()=>torso(engineer));
        at(14+work,-16+step,1,1,()=>item(hammer),.54+1.18*Math.max(work,swing));
        break;
      case 'melee':
        boots(step,6.25);
        at(2*swing,.52*bob,1,1,()=>torso(guardian));
        at(15+swing*2,-17+step,1,1,()=>item(blade),.32+1.19*swing);
        at(-9+5*swing,-16-step*.91,.96,.93,()=>sprite(key+'-shield',17,22,22,shield,3),-.12+step*.08);
        break;
      case 'ranged':
        boots(step,7);
        at(0,.63*bob,1,1,()=>torso(marksman));
        at(3-3*swing,-18+step,1,1,()=>item(repeater),-.08-.12*swing);
        break;
      case 'mage':
        at(0,bob,1,1,()=>torso(medic));
        at(11,-17+step-swing*5,1,1,()=>item(scroll),-.17+.11*bob);
        for(let i=0;i<3;i++){
          const v=(t*.77+i/3)%1;
          twinkle(16+6*sin(i*4+v*5),-21-v*25,sin(v*PI)*(2.5+swing*3),i===2?'#ffbdc4':'#e0ffdf');
        }
        break;
      case 'heavy':
        at(0,.5*bob,1,1,()=>sprite(key,42,70,4,machine,3));
        for(const x of [-20,17])at(x,-10,1,1,()=>rim(1.13),e.moving?t*7:0);
        at(24+swing*6,-33,.92,.99,()=>item(lion),swing*.19);
        break;
      case 'flyer':
        at(0,-51,1,1,()=>{
          sprite(key,57,47,35,junk,3);
          breeze(-34,5,.93,8*t);
          breeze(23,10,.74,-8*t);
          for(let i=0;i<3;i++){
            const v=(t*.8+i/3)%1;
            twinkle(-21-26*v,20+6*v+3*sin(i+t),sin(v*PI)*2.8,team.hi);
          }
        },.045*bob+.16*swing);
        break;
      case 'vanguard':rider(p,key);break;
      case 'sage':
        at(0,bob,1,1,()=>torso(astronomer));
        armillary(22+5*swing,-40-1.45*bob,.32+.032*swing,1.8*t);
        twinkle(-18,-23+bob,2.3+1.5*sin(t*2));
        break;
    }
  }
  Art.register(0,{unit,building});
})();

