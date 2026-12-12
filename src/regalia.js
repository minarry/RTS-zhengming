// Silhouettes behind the existing actors; light, cloth and loose parts in front.
// All coordinates are local. Static parts share Art's team/pose cache.
(() => {
  'use strict';
  const {at,mirror,glint,glow,oval,line,path:p,fade,sprite,ink,light}=Art.brush;
  const {sin,cos,PI}=Math, tau=PI*2;
  const gold='#f8b64e', pearl='#fff1c5', bronze='#975234', ice='#92fff6', mint='#6bffcf';
  const hues=['#ffbf54','#ff632e','#6eefff','#b886ff'];
  const steel='#243955', coal='#311f38';
  function rays(n,a,fn){
    for(let i=0;i<n;i++)at(0,0,1,1,()=>fn(i),a+i*tau/n);
  }
  function cog(x,y,r,a){
    at(x,y,r/32,r/32,()=>sprite('clockwork-rim',39,39,39,()=>{
      rays(16,0,()=>p('M-4 -30L-3 -36H3L4 -30',gold,ink,1.6));
      oval(0,0,31,31,null,ink,7);
      oval(0,0,31,31,null,bronze,4.5);
      oval(0,0,32,32,null,'#ffdd81',1.6);
      rays(8,0,()=>line(light,1.5,0,-33,0,-29));
    }),a);
  }
  function flag(x,y,t,team,s=1){
    at(x,y,s,s,()=>{
      line(ink,4,0,62,0,0);line(gold,1.6,0,62,0,0);
      p('M0 -9L4 -1L0 4L-4 -1Z',gold,ink,1.3);
      at(1,5,1,.93+.07*sin(t*3),()=>{
        p('M0 0Q11 -4 25 1L19 6L25 13L18 11L20 23L10 19L0 21Z',team.dark,ink,1.6);
        p('M0 1Q12 -2 22 2L14 5L20 10L8 8L0 12Z',team.col,null);
        p('M2 9L9 3L14 9L9 15Z',pearl,ink,1);
        line(gold,1.6,0,20,10,18,19,22);
      },.08*sin(3*t));
    },.16);
  }
  function flame(x,y,s,t,col){
    at(x,y,s,s*(1+.14*sin(5*t)),()=>{
      glow(0,-10,21,col+'88');
      p('M0 3Q-11 -3 -7 -14L-4 -9Q-6 -19 3 -26Q0 -18 6 -13L9 -17Q12 -3 0 3',col,null);
      p('M0 1Q-6 -5 -1 -12L1 -7L4 -13Q7 -4 0 1',light,null);
    },.17*sin(t*4));
  }
  function horn(x,y,s,a){
    at(x,y,s,s,()=>{
      p('M-10 2Q-1 -9 2 -42Q19 -17 9 5L0 12Z',fade(-6,0,11,-6,bronze,'#ffda85',pearl),ink,2);
      p('M1 -33L1 -8L-7 1L-1 -2Z','#fffbea',null);
      line(ink,4,-7,-5,2,-1,11,-4);line(gold,2,-7,-5,2,-1,11,-4);
    },a);
  }
  function lotus(x,y,s,t){
    at(x,y,s,s,()=>{
      for(let i=-2;i<=2;i++)at(0,0,1,1,()=>{
        p('M0 1Q-11 -6 0 -22Q11 -6 0 1Z',fade(0,-20,0,0,'#fff8f7','#ff91b8','#bd70af'),ink,1.2);
        line('#fffbce',1.5,0,-2,0,-14);
      },i*(.64+.08*sin(t*2)));
      glint(0,-5,4);
    });
  }
  function crystal(x,y,s,t,col=ice){
    at(x,y+3*sin(t*2),s,s,()=>{
      glow(0,0,19,col+'78');
      p('M0 -17L7 0L0 14L-7 0Z',steel,pearl,1.4);
      p('M0 -15L5 0L-5 0Z',col,null);
      p('M0 11V-12L-5 0Z',light,null);
      glint(0,-16,2.8+sin(t*3));
    });
  }
  function lantern(x,y,t,s=1,col='#ff4057'){
    at(x,y,s,s,()=>{
      line(gold,1.5,0,-16,0,17);line('#ff6455',2.5,0,12,0,20);
      glow(0,0,22,col+'99');
      p('M-5 -9Q-14 0 -5 9H5Q14 0 5 -9Z',col,coal,2);
      oval(0,0,4,8,'#fff3aa',gold,1);
      line(ink,5,-5,-9,5,-9);line(gold,2,-5,-9,5,-9);line(ink,4,-5,9,5,9);
    },sin(t*2)*.17);
  }
  function seal(x,y,t,s=1){
    at(x,y,s,s,()=>{
      p('M-5 -11H5V10L0 8L-5 12Z','#ffedba',coal,1.3);
      line('#cf1438',1.7,-3,-7,3,-7,0,-4,2,4,-3,-1,2,-2,-1,6);
    },.36*sin(t*3));
  }
  function stars(x,y,s,t){
    const pts=[[-49,3],[-35,-14],[-18,-9],[0,-23],[19,-20],[26,-5],[46,-9]];
    at(x,y,s,s,()=>{
      line('#bafaffac',1.25,...pts.flat());
      pts.forEach(([x,y],i)=>glint(x,y,3+sin(t*2+i),i%2?light:ice));
    },.1*sin(t));
  }
  function eclipse(x,y,r,t){
    at(x,y,r/32,r/32,()=>{
      glow(0,0,52,'#ff491f9c');
      rays(12,t*.35,()=>p('M-6 -29L3 -41L4 -30Z','#ff591c','#ffb025'));
      oval(0,0,31,31,'#341d35','#ff701a',3);
      oval(0,0,29,29,null,'#ffed8c',2);
      glint(29*cos(t),29*sin(t),6);
    });
  }
  function blade(x,y,s,a){
    at(x,y,s,s,()=>{
      p('M0 -32L4 -20L2 1H-2L-4 -20Z',ice,ink,1.4);
      p('M0 -30V0H-2L-3 -19Z',light,null);
      line(gold,2,-7,-2,0,1,7,-2);line(pearl,2,0,1,0,8);
    },a);
  }
  function arch(x,y,s,col){
    at(x,y,s,s,()=>{
      p('M-12 2V-55L-7 -61H7L12 -55V2Z',steel,ink,2);
      p('M-5 -52L0 -58L5 -52V-15L0 -10L-5 -15Z',col,gold,1.6);
      p('M-16 -62L0 -72L16 -62L10 -56H-10Z',coal,gold,2);
      line(pearl,1.8,0,-50,0,-21);
    });
  }
  // Landmarks: distinguish each school even with the production HUD hidden.
  function landmark(e,t,team,rig){
    const k=e.type,r=e.race;
    if(!['base','forge','shrine','relic','roost','temple','tower'].includes(k))return;
    const base=k==='base',y=base?-88:-71,hue=hues[r];
    glow(0,y,base?98:71,hue+'44');
    if(k==='tower'){
      const col=[gold,'#ff733e',ice,'#ca97ff'][r];
      oval(0,-77,27,27,null,col+'98',1.6);
      glint(cos(t)*27,-77+sin(t)*27,4,col);
      return;
    }
    if(r===0){
      if(base){
        mirror(()=>{flag(62,-109+27*(1-rig.engage(.14)),t,team,1.12);flag(32,-133+37*(1-rig.engage(.35)),t+1,team,.86)});
        cog(0,-103,47,.12*t+rig.open*2);
      }else if(k==='relic'){
        cog(0,-83,45,t*.33+rig.open*2);
        mirror(()=>arch(53,-19+16*(1-rig.open)-6*rig.wave,.87,'#db7c2a'));
      }else if(k==='forge'){
        mirror(side=>{
          const travel=26*(1-rig.engage(side>0?.15:.38))+side*rig.wave*8;
          arch(49,-50+travel,1,'#fa4b23');flame(49,-121+travel,.76,t,'#ff722b');
        });
      }else if(k==='shrine'){
        mirror(()=>at(12,-58,1,1,()=>{
          p('M0 0L65 -67L53 -22L39 -24L34 -9L22 -11L17 3Z',steel,gold,2);
          p('M7 -3L60 -60L47 -32L36 -31Z',team.col,ink);
          line(pearl,1.8,5,-2,42,-39,36,-16);
        },rig.wave*.13+.87*(1-rig.open)));
      }else if(k==='roost')mirror(()=>flag(57,-102,t,team,.68));
      else mirror(()=>lantern(62,-58,t,.76));
    }else if(r===1){
      if(base){
        eclipse(0,-100,50,t);
        mirror(()=>horn(48,-77,1.62,.19+.11*rig.wave-.6*(1-rig.open)));
      }else if(k==='relic'){
        mirror(()=>{horn(50,-71,1.16,.23);flame(60,-115,.8,t,'#ff641e')});
        for(let j=0;j<2;j++){
          const u=(t*1.25+j*.5)%1;
          oval(0,-66,47+29*u,44+23*u,null,'rgba(255,177,71,'+(.6*(1-u))+')',2);
        }
      }else if(k==='forge'){
        eclipse(0,-84,46,t);
        mirror(()=>horn(56,-39,1.15,.27+.13*rig.wave-.63*(1-rig.open)));
      }else if(k==='shrine'){
        mirror(()=>{horn(51,-35,1.55,.22+rig.wave*.14);horn(25,-80,1.18,.38-.75*(1-rig.open));flame(44,-76,.83,t,'#acff39')});
      }else if(k==='roost')mirror(()=>flame(47,-84,1.3,t,'#ff4823'));
      else mirror(()=>horn(48,-29,1.33,.14));
    }else if(r===2){
      if(base){
        oval(0,-72,68,68,'#90f9f023','#fff3a3',2);
        stars(0,-119,1.18,t);
        mirror(side=>{crystal(83,-80+32*(1-rig.open)+rig.wave*9,1.05,t);crystal(64,-107+54*(1-rig.engage(.43))-9*rig.wave,.63,t+side)});
      }else if(k==='relic'){
        stars(0,-108,1.18,t);
        for(let i=0;i<5;i++){
          const a=i*tau/5+t*.45+rig.open*2;
          crystal(67*cos(a)*rig.engage(i*.1),-66+30*sin(a),.74,t+i);
        }
        at(0,-64,1,1,()=>oval(0,0,72,28,null,'#8afafca9',1.6),-.33);
      }else if(k==='forge'){
        mirror(()=>{blade(33,-76+25*(1-rig.open)+6*rig.wave,1.92,.46+.09*rig.wave);blade(55,-53+31*(1-rig.engage(.36))-6*rig.wave,1.25,.53)});
      }else if(k==='shrine'){
        oval(0,-82,49,49,'#7165e76b','#cebaff',2);
        stars(0,-106,.94,t);
        mirror(side=>crystal(65,-85+23*(1-rig.open)+side*rig.wave*14,.79,t,'#a294ff'));
      }else if(k==='roost')mirror(()=>crystal(59,-61,.95,t));
      else mirror(()=>lotus(57,-22,.95,t));
    }else{
      if(base){
        oval(0,-87,58,58,'#b51f40','#ffad6e',2);
        oval(-9,-95,47,47,'#462244');
        mirror(side=>{
          const y=24*(1-rig.engage(side>0?.14:.39))+rig.wave*5;
          arch(73,-36+y,1.24,'#d83650');lantern(90,-86+y,t,.9)
        });
      }else if(k==='relic'){
        mirror(()=>{arch(53,-25,1.25,'#1ceccf');flame(53,-113,.86,t,mint)});
        oval(0,-63,43,57,'#5b268f73','#ec73fe',1.8);
        for(let i=0;i<8;i++){
          const a=t*.4+i*PI/4+rig.open*PI,s=rig.engage(i*.075);
          seal(44*cos(a)*s,-36+(-27+57*sin(a))*s,t+i,.66*s);
        }
      }else if(k==='forge'){
        mirror(()=>{flag(45,-115,t,team,.9);lantern(61,-81,t,1.2)});
        flame(0,-105,1.3,t,'#fa3156');
      }else if(k==='shrine'){
        oval(-12,-82,45,45,'#ffcb80','#fff1bb',2);
        oval(-2,-83,39,39,'#442557');
        mirror(()=>{lantern(61,-55,t,.94,mint);lantern(43,-91,t+1,.7,mint)});
      }else if(k==='roost')mirror(()=>flame(38,-77,1.2,t,mint));
      else mirror(()=>lantern(48,-60,t,.84));
    }
  }
  function facade(e,t,team){
    const r=e.race,k=e.type,base=k==='base',w=base?69:45;
    if(k==='house'||k==='depot'||k==='barracks'){
      // Smaller working buildings have modest street-level activity.
      if(k==='house'){
        if(r===0)lantern(-29,-23,t,.49);
        if(r===1)for(let i=0;i<5;i++){
          const u=(t*.44+.2*i)%1;
          oval(22*sin(i*7+u),-23-41*u,1.6,1.6,'#ffed83');
        }
        if(r===2)oval(0,1,28+9*sin(t),5+2*sin(t),null,'#b2ffefad',1.25);
        if(r===3)seal(-22,-36,t,.52);
      }
      if(k==='depot')glint(19+sin(t)*24,-16,3+1.4*sin(5*t),pearl);
      if(k==='barracks'){
        if(r===0)mirror(()=>lantern(17,-32,t,.5));
        if(r===1)mirror(()=>flame(42,-14,.64,t,'#ff6729'));
        if(r===2)glint(0,-79,3.5+sin(t*3),ice);
        if(r===3)mirror(()=>seal(39,-42,t,.55));
      }
    }
    if(base||k==='forge'||k==='shrine'||k==='relic'){
      const col=hues[r];
      if(base){
        if(!r)mirror(()=>lantern(32,-33,t,.75));
        if(r===1)mirror(()=>flame(65,-4,.94,t,'#ff6427'));
        if(r===2)mirror(()=>lotus(56,6,.82,t));
        if(r===3)mirror(()=>seal(35,-23,t,.89));
      }
      // Gold indicates research, team colour indicates training.
      const q=e.queue?.[0];
      if(q){
        const research=q.type==='research';
        at(0,base?24:18,1,.34,()=>{
          const c=Art.brush.ctx;
          c.beginPath();c.arc(0,0,w,-PI/2,-PI/2+tau*q.progress);
          c.lineWidth=5;c.strokeStyle=research?gold:team.col;c.stroke();
          rays(research?6:3,t*1.6,()=>glint(w,0,4,research?gold:team.hi));
        });
      }
      for(let i=0;i<5;i++){
        const u=(t*.35+i*.2)%1,x=(i%2?1:-1)*(w+7*sin(4*u+i));
        glint(x,-11-87*u,2.6*sin(u*PI),i%2?col:light);
      }
    }
    if(e.hp<e.maxHp*.42&&e.progress===1){
      const s=e.hp<e.maxHp*.2?1.24:.87;
      if(r===0||r===1)flame(16,-20,1.35*s,t,r?'#ff4324':'#ff852b');
      else if(r===2)flame(16,-20,s,t,ice);
      else flame(16,-20,s,t,'#c97eff');
      for(let i=0;i<6;i++){
        const u=(i/6+t*.62)%1,x=(i%2?1:-1)*(16+18*u);
        const y=-54+57*u;
        if(r===3)seal(x,y,t+i,.52);
        else if(r===2)crystal(x,-12-66*u,.36,t);
        else at(x,y,s,s,()=>p('M-5 -4L5 -2L2 5L-4 1Z',r?'#ffdfa6':'#385074',ink),u*6+i);
      }
    }
  }
  function mantle(e,t,team,swing){
    const r=e.race,y=e.air?-58:-40, k=e.type;
    if(e.moving&&(e.air||k==='vanguard'||k==='warden')){
      for(let i=0;i<3;i++){
        const j=sin(t*9+i)*3;
        line(hues[r]+'82',1.6,-13,y+i*6+j,-26,y+i*6+j+3,-34-i*3,y+i*6);
      }
    }
    if(k==='titan'){
      if(!r){
        // Counter-rotating shoulder drives and a pair of battle standards.
        mirror(()=>{
          flag(29,-99,t,team,.79);
          cog(32,-54,20,.8*t+swing);
        });
      }else if(r===1){
        mirror(()=>flame(32,-40,.9+swing*.4,t,'#ff4816'));
        for(let i=0;i<5;i++){
          const a=t+i*1.26;
          glint(-10+cos(a)*41,-56+sin(a)*37,2.5,gold);
        }
      }else if(r===2){
        at(0,-52,1,1,()=>sprite('aureole',57,57,57,()=>{
          oval(0,0,43,43,'#ffb94e3a',gold,2);
          rays(14,0,()=>{
            p('M-8 -38Q-6 -49 0 -55Q6 -49 8 -38L0 -32Z','#ffeab2',bronze,1.3);
            p('M0 -52L4 -40L0 -36L-4 -40Z','#f7a338',null);
          });
          oval(0,0,37,37,null,pearl,2.5);
        }),t*.15+swing*.13);
      }else{
        mirror(()=>{
          horn(37,-50,1.08,.33);
          line('#ffc895',1.4,48,-81,50,-34);
          seal(50,-37+3*sin(t*3),t,.85);
          flame(33,-67,1.13,t,'#fa345d');
        });
      }
    }else if(k==='avatar'){
      if(!r){
        at(-8,-57,1,1,()=>{
          // Articulated pennant-like tail vanes follow the pitching hull.
          for(let i=-1;i<=1;i++)at(0,0,1,1,()=>{
            p('M-8 -6L-59 -11L-46 -1L-56 5L-13 9Z',steel,gold,1.7);
            p('M-12 -4L-53 -9L-30 -1L-41 3L-9 2Z',team.col,null);
            glint(-54,-8,2.8);
          },i*.73+.14*sin(t*3));
          flag(-18,-48,t,team,.7);
        },.12*swing);
      }else if(r===1){
        glow(0,-42,71,'#adf92167');
        mirror(()=>p('M6 -8Q68 0 49 -45Q75 -16 40 -1L60 -4Q42 11 6 -8Z','#58863a',ink,1.7));
        for(let i=0;i<7;i++){
          const v=(i/7+t*.6)%1;
          oval((i%2?-1:1)*(43+10*sin(i+v*4)),-4-v*78,3*(1-v),4*(1-v),'#b9ff4999','#d8ff79',.75);
        }
      }else if(r===2){
        stars(0,-95,1.03,t);
        mirror(()=>at(0,-59,1,1,()=>{
          p('M8 9L33 -24L63 -40L52 -17L59 -22L40 2L43 -5L23 7Z',fade(8,0,54,-37,'#272c76','#659afa',ice),ink,1.9);
          line(ice,1.6,21,0,44,-19,36,-16,59,-36);
          glint(60,-37,3.8);
        },sin(t*4.4)*.24-swing*.35));
      }else{
        at(0,-69,1,1,()=>{
          p('M-46 -36A57 57 0 0 1 45 -36Q0 -55 -46 -36Z','#ff3975',pearl,1.4);
          mirror(()=>{
            p('M24 9L40 -36L63 -13L48 -19L54 22L38 1Z',coal,'#eb72ad',1.7);
            lantern(52,-19,t,.7);
            flame(47,-27,1,t,mint);
          });
        },.07*sin(t*2));
      }
    }else if(k==='sage'){
      if(!r){cog(-5,-37,32,t*.32);stars(-1,-55,.61,t)}
      if(r===1)mirror(()=>flame(23,-36,1.35,t,'#ff4a19'));
      if(r===2)mirror(()=>blade(24,-26+sin(t*2)*4,.85,.54));
      if(r===3)mirror(()=>{seal(29,-53+4*sin(t*3),t);flame(24,-11,.67,t,mint)});
    }else if(k==='warden'||k==='seeker'){
      const archer=k==='seeker';
      if(!r){
        if(archer)glow(0,-58,38,'#ffdf8b72');
        else at(0,0,-1,1,()=>flag(19,-62,t,team,.72));
      }else if(r===1){
        if(!archer)flame(-23,-25,1,t,'#ff6025');
        else glow(18,-45,28,'#ffb8458a');
      }else if(r===2){
        if(archer)stars(0,-83,.6,t);
        else for(let i=0;i<2;i++)blade(-13-i*9,-28-i*8+sin(t*3)*3,.84,-.72);
      }else if(!archer){
        mirror(()=>{line('#ff6183',1.3,0,-65,28,-46,30,-15);seal(30,-17,t,.63)});
      }else lantern(-27,-38,t,.7,mint);
    }else if(k==='flyer'){
      if(r===0)flag(-31,-82,t,team,.59);
      if(r===1)for(let i=0;i<3;i++)flame(-24-i*7,-43+sin(t*5+i)*6,.6-i*.1,t+i,'#ff5421');
      if(r===2)stars(1,-83,.58,t);
      if(r===3)mirror(()=>seal(40,-45+3*sin(5*t),t,.55));
    }else if(k==='heavy'){
      if(!r)cog(-14,-26,22,t*.5);
      if(r===1)mirror(()=>horn(24,-34,.81,.54));
      if(r===2)mirror(()=>crystal(26,-35,.52,t));
      if(r===3)mirror(()=>lantern(29,-45,t,.69));
    }else if(k==='mage'){
      glow(0,-29,27,['#87fe98','#ff69b8','#80caff','#47ffdb'][r]+'75');
      if(r===1)for(let i=0;i<3;i++)flame(-21+2*i,-14-i*10,.47,t+i,'#ff60b1');
      if(r===2)glint(11,-47+sin(t*4)*3,4,ice);
      if(r===3)flame(-15,-20,.62,t,mint);
    }else if(k==='melee'||k==='ranged'||k==='vanguard'){
      if(!r&&k==='vanguard')at(0,0,-1,1,()=>flag(16,-56,t,team,.68));
      if(r===1&&k==='vanguard')glow(3,-12,24,'#adff3945');
      if(r===2)for(let i=0;i<2;i++)glint(18*cos(t*2+i*PI),-22+14*sin(t*2+i*PI),2.3,ice);
      if(r===3&&k==='ranged')flame(15,-22,.51,t,'#b685ff');
    }
  }
  function finish(e,t,swing,work){
    const r=e.race,k=e.type;
    if(k==='worker'&&work>.45){
      const v=(work-.45)/.55;
      for(let i=0;i<3;i++)glint(10+v*10*cos(2*i),-10-11*v-i*3,2.6*sin(v*PI),hues[r]);
    }
    if(k==='titan'){
      if(!r){
        glow(2,-42,18+10*swing,'#ffd14598');
        glint(2,-42,4+swing*5);
      }else if(r===1){
        flame(-37,-22,1.09,t,'#ff5a1e');
        glint(31+7*swing,-44+6*swing,3+4*swing);
      }else if(r===2){
        mirror(()=>lotus(38,-8+sin(t*3)*3,.65,t));
      }else{
        line('#c73858',1.5,8,-59,3,-53,6,-50,-1,-43);
        glint(3,-53,2.8+swing*4,'#ff6489');
      }
    }else if(k==='avatar'){
      if(!r){
        glow(41,-55,15+swing*20,'#ff6629ad');
        for(let i=0;i<3;i++)flame(-28+13*i,-27,.42,t+i,gold);
      }
      if(r===1)mirror(()=>glint(29,-41+sin(t*2)*2,2.4+swing*3,'#eaff61'));
      if(r===2)glint(11,-73+sin(3.5*t)*2,4+4*swing);
      if(r===3)mirror(()=>seal(42,-26+4*sin(t*3),t,.69));
    }
    if(swing>0&&k!=='worker'){
      const x=(e.air?32:18)*swing;
      glint(x,(e.air?-56:-25)+sin(t*8)*3,3.5*swing,light);
    }
  }
  function ailments(e,t,y,w){
    if(e.burnTime>0){
      const venom=e.burnPower===5;
      for(let i=0;i<4;i++){
        const u=(t*1.5+i*.25)%1,x=w*.48*cos(7*i+u*2),h=y-4-u*27;
        if(venom){
          const a=4*(1-u);
          oval(x,h,a,a*1.15,'#629820d9','#d4ff68',1.1);
          oval(x-a*.32,h-a*.43,a*.34,a*.3,light);
        }else flame(x,h,.69*(1-u),t+i,'#ff7428');
      }
      if(venom)oval(0,y-2,17+sin(t*6)*2,5,'#a0f61c33','#cbff63',1.2);
    }
    if(e.hexTime>0)mirror(()=>{
      line('#ff6abb',1.5,0,y,18,y-12,19,y-28+sin(t*6)*3);
      seal(19,y-30,t,.56);
    });
    if(e.silenceTime>0)at(0,y-31,1,1,()=>{
      oval(0,0,10,10,'#321435df','#ffc443',1.6);
      line(gold,2,-6,5,0,-6,6,5,-6,5);
      line('#fff5b6',2.5,-8,-7,8,7);
    },.16*sin(3*t));
  }
  Art.details={landmark,facade,mantle,finish,ailments};
})();
