// Hand-drawn hero rigs. Coordinates are relative to the torso, facing right.
// Each model has its own silhouette, joints and casting motion. Nothing here
// participates in the simulation or changes a unit's collision radius.
(()=>{
'use strict';
const B=Art.brush,{path:P,line:L,oval:O,at:A,mirror:M,glow,glint,fade}=B;
const {sin,cos,PI}=Math;
const K='#100f25',N='#223154',D='#383155',I='#fff5cb',G='#ffc65e',Bz='#924824',C='#f44931',F='#ff892e',J='#4befde',W='#e2ffff',U='#4e73d6',V='#ab69ef',R='#cf417f',T='#0b666f',bone='#fff1db',ash='#63507c';
const tone=[G,F,J,'#f984b5'];
const gild=(d,a=G,b=Bz,w=1.45)=>P(d,fade(-10,-23,12,16,a,a,b),K,w);
function plate(d,a=N,w=1.55){
 const metal=a===G?fade(-9,-15,12,15,I,G,'#ca6a34',G):a===N?fade(-4,-17,10,16,'#47669c',N,'#191b37'):a;
 P(d,metal,K,w);
}
function star(x,y,size,c){
 glow(x,y,size*2.4,c+'8c');glint(x,y,size,W);
}
function studs(x,y,n,dx,dy,c=I){
 for(let i=0;i<n;i++)O(x+dx*i,y+dy*i,1.05,1.05,c,Bz,.5);
}
function crown(x,y,col,r){
 A(x,y,r,r,()=>{
  M(()=>{plate('M0 5L-9 2 -17 -11 -7 -5 -4 -11Z',G,1.3);
   L(col,1.65,-11,-5,-6,0,-2,1);});
  gem(0,-4,6,col);star(-1,-7,2.3,col);
 });
}
function gem(x,y,s,c,shine=true){
 A(x,y,s,s,()=>{
  plate('M0 -1.25L.94 0 0 1.18 -.94 0Z',G,.2);
  P('M0 -.91L.65 0 0 .88 -.65 0Z',c,K,.13);
  if(shine)P('M0 -.8L.03 0 -.52 .07Z',W,null);
 });
}
function radial(n,x,y,a,fn){
 for(let i=0;i<n;i++)A(x,y,1,1,()=>fn(i),a+i*2*PI/n);
}
function wheel(x,y,r,a,c,n=8){
 A(x,y,r/20,r/20,()=>{
  O(0,0,18,18,'#35214e80',K,5);
  O(0,0,18,18,null,G,2.1);
  O(0,0,14.7,14.7,null,c,1.4);
  radial(n,0,0,a,()=>{plate('M-3 -16L0 -24 3 -16 0 -12Z',G,1);L(I,1,0,-22,0,-17)});
 });
}
function petal(x,y,sz,a,c,tip=W){
 A(x,y,sz,sz,()=>{
  gild('M0 0Q-11 -12 0 -28Q11 -12 0 0Z',tip,c,1.6);
  P('M0 -2Q-6 -10 0 -24L2 -11Z',c,null);L(tip,1,0,-20,0,-7);
 },a);
}
function lotus(x,y,size,c,bloom){
 A(x,y,size,size,()=>{
  for(let i=-2;i<=2;i++)petal(i*5,0,.8, i*(.52+bloom*.11),c);
  M(()=>{gild('M0 -1Q-8 -19 -33 -10Q-21 5 0 -1',bone,c,1.6);L(c,1.5,-24,-9,-7,-3)});
  gem(0,-5,6,c);
 });
}
function tusk(x,y,scale,a,c=I){
 A(x,y,scale,Math.abs(scale),()=>{
  gild('M-5 1Q-4 -15 11 -26Q3 -10 5 1Z',c,Bz);
  P('M-2 -3Q-1 -14 8 -22L1 -5Z',I,null);L(Bz,1.6,-3,-5,3,-3);
 },a);
}
function feather(x,y,s,a,c){
 A(x,y,s,s,()=>{
  gild('M0 0Q-12 -19 0 -39L4 -22 2 -18 6 -21Q9 -6 0 0',c,N,1.7);
  P('M-2 -6L0 -36 1 -12Z',I,null);
  L(K,1,-4,-18,0,-14,4,-19);L(G,1,-4,-12,0,-8,5,-14);
  P('M-3 -14L-1 -26 0 -13Z',W,null);
 },a);
}
function wings(x,y,size,a,col,spread=1){
 M(()=>A(x,y,size,size,()=>{
  for(let i=4;i>=0;i--)feather(10+i,0,1.38-i*.13,.51+i*.32*spread,i%2?col:I);
  plate('M-4 3Q4 -16 36 -22L19 -6 26 -5 5 6Z',col);
  P('M2 -4L29 -18 12 -4 5 0Z',W,null);gem(8,-4,5,col);
 },a));
}
function streamer(x,y,c,a,s=1){
 A(x,y,s,s,()=>{
  plate('M0 -4Q-12 -10 -23 -3Q-34 3 -49 -5L-39 5 -46 9Q-31 13 -20 5Q-10 0 0 5Z',c,1.5);
  P('M0 -3Q-11 -8 -23 0Q-36 6 -43 0Q-34 9 -21 2Q-7 -5 0 0Z',I,null);
 },a);
}
function fire(x,y,c,s,a=0){
 A(x,y,s,s,()=>{
  P('M0 4Q-13 1 -7 -14L-3 -8Q2 -15 -1 -26Q12 -17 6 -9L10 -14Q13 2 0 4',c,K,1.45);
  P('M0 2Q-6 -2 2 -13Q9 0 0 2',I,null);glint(1,-3,3,W);
 },a);
}
function bell(x,y,c,s=1){
 A(x,y,s,s,()=>{
  O(0,1,7,10,c,K,2);
  L(G,1,0,-9,0,9);L(I,1.7,-3,-5,-3,4);L(K,4,-4,-9,4,-9);L(G,2,-4,-9,4,-9);
  L(K,4,-4,10,4,10);L(G,2,-4,10,4,10);L(C,2,0,11,0,17);
 });
}
function arcBlade(x,y,s,a,c){
 A(x,y,s,s,()=>{
  gild('M-4 -5L-6 -30 0 -48 6 -30 4 -5 0 0Z',I,c,1.9);
  P('M0 -44L4 -26 2 -8 0 -6Z',c,null);L(K,3,0,-5,0,14);
  plate('M-12 -10L0 -6 12 -10 7 -2 -.2 0 -7 -2Z',G,1.6);gem(0,-5,4,c);
 },a);
}
function legs(q,col){
 for(const s of [-1,1])A(10*s+4*s*q.step,19-Math.abs(q.step)*2,1,1,()=>{
   plate('M-7 -1L8 1 6 12 11 16 10 21 -7 21 -8 15 -6 11Z',col);
   L(G,2,-6,6,1,8,6,5);L(q.team.col,2,-6,11,5,11);L(K,3,-6,21,10,21);
 },q.step*s*.32);
}
// A layered cuirass with independently posed arms and boots.
function robe(q,col,trim,long=false){
 const {team,cast,hit,bob}=q;
 if(!long)legs(q,N);
 A(0,-2*cast,1,1,()=>{
  if(long){
   plate('M-9 -5Q-10 20 -30 35L-14 33 -18 40Q6 42 23 32L15 31Q9 13 12 -2Z',trim);
   P('M-2 2Q0 23 -12 36L12 32 4 11Z',col,G,1.5);
   L(G,2,-25,33,-10,25,-14,33);
  }else {
   plate('M-15 5L13 6 21 23 10 29 0 23 -10 30 -23 23Z',col);
   M(()=>{L(G,2,0,14,11,23,18,19);L(team.col,2,3,10,12,17)});
  }
  gild('M-17 -10L0 -17 17 -9 11 13 0 18 -11 12Z',col,N);
  M(()=>{plate('M-2 -6L-17 -15 -27 -9 -18 2 -8 -1Z',trim);L(G,2,-23,-8,-16,-10,-9,-6)});
  L(G,2.4,-14,-6,0,5,14,-6);
  M(()=>{L(I,1,-21,-7,-13,-5,-9,-1);studs(11,0,3,3,-1);L(G,1,-7,13,-11,23)});
  L(K,5,-12,9,12,9);L(team.col,3,-12,8,12,8);gem(0,7,5,team.col);
  O(-17,5+2*bob,5,6,trim,K,2);
  A(13,-4,1,1,()=>{
   plate('M0 0L12 -2 16 9 6 13 -1 7Z',col);L(G,2,5,1,8,10);
   O(15,4,5,6,trim,K,2);
  },-.3-.72*hit-cast*.5);
 });
}
function face(x,y,s,col,mask,style){
 A(x,y,s,s,()=>{
  plate('M-16 -6Q-16 -21 3 -19Q19 -19 18 -2L16 9 7 16 -8 13 -15 18Z',col);
  plate('M-8 -6L17 -7 15 7 8 14 -4 10 -8 4Z',mask);
  P('M-7 -5L18 -7 16 -1 8 3 -5 0Z',K,null);
  if(style===K){
   P('M-9 -4Q4 -12 16 -7L15 2 7 8 -5 5Z',I,null);
   L(K,1.75,-4,-1,2,0);L(K,1.75,10,0,14,-2);
   L(Bz,1.1,5,5,9,5);L(R,1.2,-6,2,-3,3);
  }else{
   L(style,2,-3,-3,4,-1);L(style,2,11,-2,15,-4);
   L(G,1,6,1,8,7,10,0);L(G,1.3,0,6,5,9,13,6);
  }
  plate('M-21 -4Q-14 -24 0 -20Q17 -19 22 -7L9 -10 3 -5 -7 -8Z',col,2);
  L(G,2,-18,-5,-7,-10,3,-7,10,-12,18,-9);
  gem(3,-12,5,style===K?J:style);L(G,1.6,-10,-3,-8,9);
  P('M-17 -6L-9 -18 1 -19 -5 -15 -8 -8Z','#fff7d755',null);
  L(G,1.3,-14,-3,-11,8,-15,13);L(I,1,-15,1,-9,-1);
 });
}
function plume(x,y,col,a){
 A(x,y,1,1,()=>{
  gild('M0 0Q-9 -22 -28 -14L-20 -11Q-32 -11 -40 4Q-28 -5 -22 1L-24 -4Q-6 4 0 0',col,C,1.8);
  P('M-4 -4Q-13 -13 -29 -7Q-16 -14 -4 -4',I,null);
 },a);
}
function gear(x,y,r,a,col){
 A(x,y,r/18,r/18,()=>{
  radial(8,0,0,a,()=>plate('M-4 -14L-3.5 -21 3.5 -21 4 -14Z',G,1.4));
  O(0,0,16,16,Bz,K,1.8);O(0,0,12,12,N,G,2.3);
  radial(4,0,0,a,()=>L(G,2.4,0,-11,0,-5));gem(0,0,7,col);
 });
}
function helm(q,col,style=0){
 A(1+q.hit*3,-19-q.cast*3,1,1,()=>{
  if(style!==2)plume(-3,-13,style===1?G:C,.15+q.bob*.1);
  if(style===1)M(()=>tusk(15,-7,.65,.48));
  if(style===2)wheel(0,-1,21,q.t*.7,J,6);
  face(0,0,.94,col,style===2?I:Bz,q.team.hi);
  if(style===0)gild('M-10 -11L-19 -22 -8 -17 -3 -11Z');
  if(style===0)L(G,2,-8,4,1,11,9,9,14,5);
 });
}
function fist(x,y,size,angle,col){
 A(x,y,size,size,()=>{
  gild('M-12 -13L10 -14 16 4 11 15 -11 14 -15 -1Z',col,N);
  for(let i=-1;i<2;i++){
   plate('M'+(i*8-4)+' 0h8v13h-8Z',G,1.25);L(Bz,1.4,i*8-3,7,i*8+3,7);L(I,1,i*8-2,2,i*8+1,2);
  }
  L(I,1.2,-10,-11,8,-11);
  gem(0,-6,7,col);
 },angle);
}


// Tianheng: enamel plate, exposed escapements, lacquered banners and sun sails.
function engine(q,recoil){
 M(()=>{
  A(22+q.step*2,21,1,1,()=>{
   plate('M-11 -10L10 -8 16 14 7 19 -15 16Z',N);
   L(G,3,-11,14,13,13);gear(0,1,12,q.step*.4,q.team.col);
  });
 });
 gild('M-36 -8L-25 -25 19 -25 37 -7 29 16 1 25 -31 13Z',q.team.mid,N);
 M(()=>{L(G,3,0,20,28,10,31,-4);L(q.team.col,3,0,14,25,5)});
 gear(-7*recoil,0,19,q.t,J);
}
function bow(x,y,s,a,col){
 A(x,y,s,s,()=>{
  M(()=>{plate('M-3 1L-8 -17 -22 -22 -30 -33 -6 -25 2 -13 5 0Z',col);L(I,1.7,-25,-28,-11,-20,-4,-8)});
  L(G,2,-28,-31,-22,0,-28,31);L(K,7,-28,0,21,0);L(G,4,-27,0,19,0);
  gem(20,0,7,F);gem(0,0,6,J);
 },a);
}
function cloudHull(q,dragon){
 const {team,hit,cast,bob,t}=q;
 streamer(-21,-5,team.col,.24+.13*bob,.75);
 if(dragon)wings(10,-13,.89,.26+bob*.12-.23*cast,team.mid,.8);
 else M(()=>A(19,-8,1,1,()=>{
  gild('M-7 1L2 -38 22 -30 32 -7 15 -11 6 -2Z',I,F);
  L(Bz,1.8,1,-34,5,-6);L(G,1.5,5,-29,21,-24,25,-15);
 },bob*.11));
 A(-3,-6,1,1,()=>{
  for(let j=0;j<(dragon?2:3);j++)A(0,-j*11,1-j*.14,1,()=>{
   plate('M-15 2V-11H15V2Z',Bz);L(I,5,-11,-5,11,-5);
   for(let i=-2;i<=2;i++)L(C,1.4,i*5,-9,i*5,-2);
   plate('M-23 -16Q-14 -11 0 -23Q13 -11 23 -16L15 -9H-15Z',N);
   L(G,1.8,-22,-15,-14,-11,15,-11,22,-15);studs(-11,-14,6,4,0);
  });
 });
 gild('M-50 -3Q-12 5 28 -6L48 -18 39 11 14 28 -24 25 -42 17Z',team.mid,N,2.5);
 L(G,3,-44,3,-25,14,16,16,40,1);
 for(let i=-1;i<2;i++)gear(-7+i*16,12,7,t*1.8,team.col);
 if(dragon){
  A(27+hit*4,-4-cast*6,.94,.94,()=>{
   tusk(-7,-9,.9,-1.07);tusk(6,-9,.72,-.28);
   gild('M-15 -11L-24 -25 3 -16 14 -10 30 -7 25 4 8 7 -4 16 -19 8 -8 3 -20 1Z',I,Bz);
   P('M-21 -21L-7 -10 4 -11 -10 -3 -12 8 -3 2 -1 7 -10 12 -18 8 -8 3 -17 1 -10 -6Z',Bz,null);
   L(G,2,-13,-11,-2,-7,6,-9,12,-7);L(I,1.4,8,-7,16,-5,26,-5);
   plate('M-1 -6L14 -3 9 1Z',J,1.6);L(K,2,16,0,27,-1);
   star(8,-3,2.8,J);gem(-5,-6,3.8,C);
   plate('M14 6L19 5 17 12Z',I,1);
   L(G,1.8,27,2,34,0,35,-8,30,-11);L(Bz,1.2,0,7,6,12,3,18);
   L(G,2,18,2,29,9,23,16,8,15);fire(18,10,F,.46+q.cast*.24,1.1);
   if(cast>.03)fire(26,1,J,.55+cast,1.5);
  },-.1+cast*.18);
 }else M(()=>A(22,17,1,1,()=>{bell(0,6,F,.75);fire(0,17,J,.4+.11*bob,PI)},bob*.18));
}
const dynasty={
 worker(q){
  gear(-19,-11,21,q.t*.8,q.team.col);streamer(-13,1,C,-.31,.67);
  robe(q,Bz,N);helm(q,T,1);
  A(24,-1,1,1,()=>{
   L(K,7,0,19,0,-25);L(G,3,0,17,0,-23);
   plate('M-16 -36H15L20 -29 15 -19H-16L-21 -27Z',N);
   L(G,3,-15,-33,-15,-21);L(G,3,14,-33,14,-21);gem(0,-27,8,J);
  },.17+q.work*.75+q.hit*.86-q.cast*.46);
 },
 melee(q){
  M(()=>A(21,-5,1,1,()=>{
   L(K,4,0,-34,0,18);
   plate('M-3 -30L15 -34 11 -9 6 -13 1 -5Z',C);L(G,2,1,-26,10,-29);
  },.25+q.cast*.32));
  robe(q,N,Bz);helm(q,U);
  A(15+q.hit*9,10-q.cast*6,1,1,()=>{
   plate('M-21 -16L0 -26 21 -16 18 14 0 28 -19 13Z',G,2.5);
   plate('M-17 -12L0 -21 17 -12 14 12 0 22 -15 10Z',N);
   M(()=>{L(q.team.col,3,2,-9,14,-12,9,7,2,13);L(I,1.5,4,15,15,9)});
   gear(0,-1,11,-q.cast,G);
  },-.15+q.hit*.2);
 },
 ranged(q){
  for(let i=0;i<3;i++)arcBlade(-14-i*5,5,.85,-.78+i*.2,J);
  streamer(-14,-9,C,-.35,.8);robe(q,T,N);helm(q,N,0);
  A(16+q.hit*5,4,1,1,()=>{
   for(let i=-1;i<=1;i++)bow(3,i*8,.85,.1*i+q.cast*i*.27,i?Bz:G);
   gear(-3,0,8,q.t*2,q.team.col);
  },-.17-q.cast*.4);
 },
 heavy(q){
  for(let i=-1;i<=1;i++)A(i*21,-7+q.hit*7,1,1,()=>{
   plate('M-12 1L-10 -34 9 -34 13 3Z',N);
   for(const y of [-7,-25])L(G,4,-10,y,10,y);
   O(0,-34,11,7,K,G,3);fire(0,-34,i?F:J,.44+q.cast*.57+q.bob*.09);
  },.48+i*(.3+q.cast*.18));
  engine(q,1);
  M(()=>{gear(31,10,13,q.t*1.2,G);tusk(32,-3,.7,.54)});
 },
 mage(q){
  wheel(-1,-9,32,.3*q.t,J);streamer(-12,-10,q.team.col,-.42,.87);
  robe(q,I,T,true);face(3,-18,.94,T,bone,K);
  A(30,0,1,1,()=>{
   L(K,6,0,-24,0,32);L(G,2.5,0,-24,0,32);
   O(0,-26,10,12,I,T,2);O(0,-39,7,7,I,T,2);L(C,4,-6,-33,7,-33);
   gem(0,-24,6,J);
  },q.hit*.5+.12);
  for(let i=-1;i<=1;i++)petal(-21,13,.77+q.cast*.24,i*.71,J);
 },
 flyer:q=>cloudHull(q,false),
 sage(q){
  wheel(-1,-4,37,q.t*.41,q.team.col,12);wheel(0,-4,27,-q.t*.5,G,7);
  robe(q,N,V,true);face(2,-15,.95,N,I,K);
  plate('M-20 -31L-12 -42H10L22 -31 5 -27Z',G);gem(1,-35,6,U);
  A(2,11,1,1,()=>{
   O(0,0,30,10,N,G,2);
   for(let i=0;i<7;i++){const a=q.t+i*PI*2/7;gem(24*cos(a),8*sin(a)-q.cast*14,3,J)}
   glint(0,-q.cast*10,6+q.cast*5,I);
  },-.24+q.bob*.1);
 },
 vanguard(q){
  const {step,team,cast,hit}=q;
  streamer(-26,7,I,-.44+step*.22,.67);
  for(let i=0;i<4;i++)A(i<2?-20:16,14,1,1,()=>{
   plate('M-5 -4L7 0 4 13 11 23 5 27 -3 18Z',i%2?I:'#92adc5');
   L(K,3,5,24,10,22);
  },(i%2?1:-1)*(.35+step*.48));
  O(-2,9,31,15,I,K,2.5);wings(1,5,.7,.45-cast*.55,team.mid,.55);
  A(-6,-11,.8,.8,()=>{robe(q,N,Bz,true);helm(q,N)});
  gild('M9 15L17 -13 24 -23 28 -12 45 -4 42 7 29 2 27 17Z',I,'#9ad4ed');
  plate('M11 -14L24 -17 38 -8 23 -5 14 11Z',G);gem(25,-10,4,team.col);
  L(K,5,-28,11,49,-14-hit*10);L(G,2,-28,11,49,-14-hit*10);gem(47,-13-hit*10,6,I);
 },
 warden(q){
  streamer(-8,-6,C,-.2+q.bob*.12);robe(q,N,'#d05629');helm(q,N,1);
  M(()=>arcBlade(17+q.hit*5,5,1.04,.29+q.hit*.85+q.cast*.5,q.team.col));
  plate('M-13 7L-1 0 14 6 9 21 -2 26 -10 21Z',Bz);gem(1,12,8,G);
 },
 titan(q){
  const {team,hit,cast}=q;
  M(()=>{gear(22,-6,21,q.t*.7,team.mid);tusk(31,-12,.94,.3+cast*.3)});
  M(()=>A(14+q.step*4,27,1,1,()=>{
   plate('M-10 -12L9 -13 16 12 11 17 -13 15Z',N);L(G,4,-10,10,11,10);gem(0,0,7,team.col);
  }));
  gild('M-30 -18L0 -27 29 -16 23 13 0 28 -23 13Z',team.mid,N);
  face(1,-21,.89,N,G,J);tusk(-11,-30,.62,-.69);tusk(12,-30,.6,.24);
  crown(2,-34,J,.98);
  M((side)=>{const h=side===1?hit:0;
   plate('M13 -9L24 -24 44 -17 41 -3 22 0Z',G);L(I,2,20,-12,27,-19,40,-15);
   L(Bz,2.4,24,-5,28,-12,41,-9);gem(29,-10,5,team.col);studs(33,-7,3,3,-.3);
   fist(34+4*h,14-h*8-cast*25,1.22,-.19-h*.8+cast*.94,team.mid);
  });
  gear(0,2,20,q.t,J);O(0,2,10,10,T,G,2);gem(0,2,9,J);glow(0,2,11+cast*16,'#85ffcaab');
 },
 seeker(q){
  streamer(-8,13,q.team.col,.05+.1*q.bob,.93);
  streamer(-8,18,I,-.38-q.bob*.1,.87);
  M(()=>A(0,-6,1,1,()=>{
   gild('M0 4L10 -19 57 -29 37 10 14 1 13 19Z',q.team.col,N);
   L(G,2,1,-1,48,-25,24,3,18,-10);L(I,2,6,-4,26,-8,41,-16);
  },q.bob*.16-q.cast*.55));
  face(3,-5,.85,N,Bz,J);gear(2,15,13,q.t*3,q.team.col);
  L(G,2,-14,-14,0,17,17,-13);
 },
 avatar:q=>cloudHull(q,true)
};


// The Wild Court. The hind legs, front paws, jaw and tails move separately.
function paw(x,y,s,a,c,claws=3){
 A(x,y,s,s,()=>{
  plate('M-6 -4L6 -5 8 9 12 14 10 19 -7 18 -9 7Z',c);
  L(G,2.5,-7,9,8,7);L(Bz,1,-6,12,6,10);L(I,1,-5,8,2,7);
  for(let i=0;i<claws;i++)P('M'+(-3+i*5)+' 13l5 6 -6 0Z',I,K,1);
 },a);
}
function pelt(q,c,bristles=false){
 const {step,hit,team}=q;
 for(const x of [-21,14])paw(x+3,16,.93,-.46*step-.34,N);
 gild('M-32 6Q-31 -16 -8 -14L7 -21 10 -16 20 -22 31 -3 21 17 -4 21 -15 15 -25 23Z',c,D);
 if(bristles)for(let i=0;i<5;i++)tusk(-22+8*i,-8-i,.72,-1);
 P('M-29 0L-26 -9 -10 -12 -20 -6 -13 0 -22 -1 -25 7Z','#ffedbd85',null);
 L(G,3,-21,-6,-12,10,2,16,15,9);gem(-9,7,7,team.col);studs(-21,-4,3,2,3);
 for(const x of [-20,15])paw(x,17,1.04,(x<0?.1:-.37)+step*.51-(x>0?hit:0),c);
}
function muzzle(x,y,s,q,c,crest=1){
 A(x,y,s,s,()=>{
  plate('M-11 -4L-22 -19 -6 -15 4 -19 13 -24 14 -14 22 -1 32 2 28 11 17 10 9 19 2 15 -6 23 -10 14 -21 17 -15 7 -23 5Z',c,2.3);
  if(crest)P('M-16 -14L-7 -11 -11 -5Z',F,K,1.2);
  P('M-12 0L3 -6 15 -4 5 4Z',K,null);
  L(I,2.8,0,-2,9,-2);O(6,-2,1.35,1.35,C);glint(5,-3,1.45);
  L(G,1.5,-14,-10,-6,-7,-14,1,-6,7,-10,15);
  P('M-20 15L-10 5 -7 11 3 7 -3 17 -7 12Z',Bz,null);
  P('M-8 -9L7 -8 16 -4 5 -6 -12 -5Z',G,null);
  plate('M12 1L31 2 25 7 11 7 3 13Z',bone);
  P('M22 1L32 2 29 7 24 7Z',K,null);
  A(8,8,1,1,()=>{
   plate('M-5 1L21 -2 15 8 0 8Z',K);
   L(C,2,4,5,16,2);L(G,2,4,8,14,7);
  },q.hit*.35+q.cast*.58);
  plate('M11 5L16 6 13 15Z',I,1);
  L(G,1.3,18,2,24,3);L(I,1.3,-10,3,-3,6,-7,10);
  if(crest===2){tusk(-4,-11,.84,-1.1);tusk(5,-15,.59,.1)}
  if(crest)gem(1,-11,5,q.team.col);
 },-q.cast*.44);
}
function snake(x,y,s,c,a,col,hit){
 A(x,y,s,s,()=>{
  plate('M-15 9Q-20 -4 -12 -15L-2 -10 6 -12 20 0 13 7 -1 6 -3 14Z',c,2);
  P('M-7 -7L11 -2 0 3Z',K,null);L(I,2,-2,-4,5,-2);
  L(G,1.8,-13,-11,-4,-8,4,-9,11,-5);L(G,1,-4,7,2,3,16,1);
  O(3,-3,1.4,1.5,F);P('M-8 -8L-20 -19 -4 -12Z',G,K,1);
  P('M10 5L15 5 12 13Z',I,K,1);
  L(F,1.5,8,8,19+hit*4,10,22+hit*4,8);gem(-8,1,4,col);
 },a);
}
function coil(q,col){
 for(let i=0;i<2;i++){
  const x=(i?5:-3)+q.bob*2,y=30-i*12;
  O(x,y,39-i*5,11,col,K,2.5);L(G,2,x-28,y-5,x-4,y-8,x+24,y-3);
  for(let j=-2;j<=2;j++)P('M'+(x+j*12-5)+' '+y+'l6 6 5 -6 -6 2Z',J,null);
 }
}
function bird(q,c,plumage){
 const {team,bob,cast,hit}=q;
 for(let i=-2;i<=2;i++)feather(-8,8,.94+i*.04,PI+.84+i*.43+bob*.17,i%2?plumage:c);
 wings(0,-7,.96,.24+.31*bob-.55*cast,c,.79);
 gild('M-11 -18L6 -22 20 -10 16 9 3 24 -15 17 -22 24 -16 5Z',I,c);
 L(G,2,-14,1,0,12,15,0);gem(1,11,8,team.col);
 A(9+hit*6,-16-cast*5,1,1,()=>{
  plate('M-10 5L-27 0 -17 -4 -33 -17 -12 -11 -19 -22 6 -13 13 -7 19 0 10 7 0 13Z',plumage);
  P('M-5 -5L16 -2 5 4Z',K,null);L(I,2,4,-2,10,0);
  plate('M12 -1Q29 0 22 13L16 6 9 5Z',G,1.6);L(G,1.7,-19,-13,4,-7);
  L(I,1.6,-10,-13,-5,-9,5,-7);L(Bz,1,-9,-1,-4,5,6,8);
  gem(-3,-7,4,team.col);star(7,-1,2.7,J);
 },-.25*cast);
 paw(9,18,.65,-.5-hit,c,2);
}
const wild={
 worker(q){
  for(let i=0;i<5;i++)A(-20+i*8,-8-7*sin(i*.75),1,1,()=>{
   plate('M-15 15L-16 -1 0 -20 12 -1 4 15Z',i%2?Bz:F);
   L(G,2,-13,1,0,-13,7,-3);
  },-.5);
  pelt(q,Bz);muzzle(20,-3,.72,q,F,0);
  A(28,13,1,1,()=>{for(let i=0;i<3;i++)tusk(i*5,0,.85,1.97+i*.17)},q.work+q.hit);
 },
 melee(q){
  for(let i=0;i<3;i++)streamer(-15,4,i===1?G:C,.22+i*.48+.2*q.bob,.84);
  pelt(q,F);muzzle(15+q.hit*5,-7,.95,q,I,1);tusk(26,-19,.8,.55);
  L(C,3,-19,-5,-29,5);gem(11,13,6,q.team.col);
 },
 ranged(q){
  for(let i=0;i<8;i++)feather(-17+i*4,-4,.8+sin(i*.42)*.4,-1.53+i*.24-q.cast*.32,i%2?G:q.team.col);
  pelt(q,ash);muzzle(13+q.hit*5,2,.88,q,Bz);tusk(32,12,1.13,-.2);
 },
 heavy(q){
  pelt(q,N,true);
  A(-13,-15,1,1,()=>{
   O(0,0,20,19,C,K,3);O(0,0,16,16,I,G,2);
   radial(8,0,0,0,()=>O(0,-16,1.8,1.8,G,K,1));gem(0,0,9,F);
  },q.bob*.1);
  muzzle(14,-7,.98,q,D,0);
  A(12,-14,1,1,()=>M(()=>{gild('M5 1Q22 15 38 -1Q43 -15 30 -26Q36 -2 10 -10Z',I,Bz);L(G,3,13,-8,10,3)}),-.16);
  gem(21,-13,7,q.team.col);paw(9,16-q.cast*12,1.31,-q.hit,N);
 },
 mage(q){
  for(let i=-4;i<=4;i++)A(-5,8,.83,.9,()=>{
   gild('M0 5Q-30 -6 -15 -34L0 -57Q10 -37 8 -14Z',i%2?bone:'#ffb6cd',i%2?F:R,2);
   P('M-15 -34L-6 -29 4 -35 0 -54Z',I,null);
  },i*.36-.19+.07*sin(q.t*3+i)-q.cast*i*.045);
  O(5,19,15,19,I,K,2);paw(9,20,.94,-.31,I);muzzle(3,-1,.96,q,bone);
  crown(4,-14,R,.95);L(R,1.2,0,5,-7,9,6,7);
  gem(7,20,8,q.team.col);fire(29,19,F,.6+q.cast*.65);
 },
 flyer(q){bird(q,C,G);fire(-21,14,F,.73+q.cast*.3,-1.2)},
 vanguard(q){
  coil(q,'#198357');
  M(()=>{gild('M5 23Q40 -3 30 -35L6 -22Z',J,T);L(G,2,12,10,23,-13,28,-26)});
  plate('M-8 21Q-30 3 -13 -18L7 -20Q-4 -1 17 18Z',I);
  L(Bz,2,-11,-6,3,-5);L(Bz,2,-9,4,8,5);
  snake(7+q.hit*7,-19,1.42,T,-.22-q.cast*.32,q.team.col,q.hit);gem(1,20,7,G);
 },
 sage(q){
  for(let i=-1;i<2;i++)fire(20*i,-11,C,1.14+.16*sin(q.t*5+i),i*.3);
  M(()=>paw(12,15,1.16,.1,N));
  O(0,-3,27,27,D,K,2);M(()=>{fist(32,7-q.cast*23,1.3,-.3-q.hit,C);L(F,3,11,-12,21,-3,16,2,24,8)});
  muzzle(0,-14,.92,q,Bz,1);gem(0,11,10,q.team.col);
 },
 warden(q){
  streamer(-19,0,V,.26+.13*q.bob,.78);pelt(q,ash);
  muzzle(9,-19,.98,q,D,1);muzzle(22+q.hit*7,3,.94,q,'#9b94bb',1);
  L(G,2,-7,-12,1,20,16,23);gem(3,12,8,q.team.col);
 },
 titan(q){
  wheel(-8,-13,31,q.t*.54,F,13);O(-8,-13,27,27,K,F,2);
  for(let i=0;i<4;i++)fire(-19+i*10,-6,F,1.44+.14*q.bob,-1.16+i*.23);
  streamer(-20,6,C,.86+.25*q.bob,.85);pelt(q,N,true);
  muzzle(8+5*q.hit,-11,1.26,q,D,2);
  fire(2,-21,F,.88+q.cast*.41,-.7);star(15,-14,4,F);
  L(G,4,-9,-6,-3,17,17,21);gem(6,15,10,q.team.col);
  fire(28,19,C,.76+.35*q.cast,.5);paw(19,18,1.14,-.39-q.hit,N);
 },
 seeker(q){
  let x=-22,y=4;
  for(let i=0;i<8;i++){const a=PI*1.02+i*.49+q.bob*.08+q.cast*.26;
   x+=11*cos(a);y+=11*sin(a);O(x,y,8,7,i%2?Bz:F,K,1.9);L(G,1.7,x-5,y-3,x+3,y-4)}
  tusk(x,y,.86,2.12);
  for(let i=0;i<4;i++)L(K,4,-25+i*12,10,-35+i*13,17,-41+i*14+q.step*3,30);
  O(-5,6,25,14,F,K,2);
  for(let i=0;i<4;i++)A(-24+i*10,2,1,1,()=>{
   plate('M-4 -8L7 -10 11 -3 5 10 -4 7Z',i%2?Bz:G,1.5);
   L(I,1.4,-3,-6,5,-7,7,-3);
   L(T,3,-8,12,-11,18,-14+q.step*2,26)
  });
  gem(0,4,8,q.team.col);star(12,2,2.7,C);
  for(let i=-1;i<=1;i+=2)A(19,6+i*7,1,i,()=>{
   plate('M-8 0L8 -10 25 -8 33 3 16 -1 26 9 15 11 0 6Z',G);gem(8,0,5,C);
  },i*(.41-q.hit*.33+q.cast*.28));
 },
 avatar(q){
  coil(q,T);
  for(const i of [-4,4,-3,3,-2,2,-1,1,0]){
   const sign=Math.sign(i),x=i*11.8+sin(q.t*2+i)*2+q.hit*3,y=-32+i*i*2.35+q.bob*2-q.cast*4;
   const ctx=B.ctx;
   ctx.beginPath();ctx.moveTo(i*2,23);ctx.bezierCurveTo(i*3,-2,x+sign*11,y+20,x,y+2);
   for(const [c,width] of [[K,12],[i%2?T:'#18794f',9],[i%2?J:'#bcf383',2]]){
    ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke();
   }
   A(x,y,i<0?-1:1,1,()=>snake(0,0,i===0?1.05:.59,i?T:'#1f9869',Math.abs(i)*.13-.33*q.cast,G,q.hit));
   if(!i)crown(x,y-8,C,.95);
   if(i){
    O(x+sign*1,y+9,3.2,1.35,G,K,.7);
    star(x+sign*2,y-1,1.95+q.cast,J)
   }
  }
  gild('M-33 14L-15 19 0 13 14 19 34 12 20 32 0 39 -22 30Z',G,Bz);
  M(()=>{gild('M4 26L26 20 19 29 7 34Z',J,T,1.3);studs(10,30,4,3,-1.3)});
  gem(0,26,12,q.team.col);
 }
};


// Kunlun: moving sword formations, hinged moon rings, floating jade and silk.
function moon(x,y,r,a,c){
 A(x,y,r/30,r/30,()=>{
  gild('M15 -26A30 30 0 1 0 22 21Q-16 20 -13 -4Q-9 -21 15 -26Z',I,c);
  P('M-24 -12Q-29 18 6 26Q-19 15 -24 -12',c,null);gem(-23,1,6,c);
 },a);
}
function temples(x,y,s,col){
 A(x,y,s,s,()=>{
  for(let j=0;j<3;j++)A(0,-j*9,1-j*.18,1,()=>{
   plate('M-10 0V-9H10V0Z',I);L(G,2,-5,-9,-5,0);L(G,2,5,-9,5,0);
   plate('M-18 -14Q-10 -8 0 -20Q10 -8 18 -14L11 -6 -10 -6Z',col);
   L(G,1.5,-16,-12,-9,-8,12,-8);
  });
 });
}
function immortal(q,c,kind){
 streamer(-8,-10,c,.35+.1*q.bob,.89);streamer(-8,-3,I,-.35-q.bob*.21,.85);
 robe(q,bone,c,true);
 M(()=>petal(10,-20,.91+q.cast*.23,1.1,c));
 face(3,-17,.92,c,I,K);
 if(kind===1)M(()=>feather(9,-22,.68,.6,J));
 if(kind===2)moon(3,-24,16,q.t*.85,G);
 gem(2,-30,6,q.team.col);star(2,-33,2.5,J);
 M(()=>{L(G,1.5,11,-14,16,-9,18,3);gem(18,4,3,c)});
}
function mirrors(q){
 for(let i=0;i<3;i++){
  const a=i*2.1+.38*q.t,x=38*cos(a),y=17*sin(a);
  A(x,y,.62,.87,()=>{O(0,0,16,24,N,G,2);O(0,0,12,20,J,W,2);
   P('M-8 13L6 -16 10 -11 -4 18Z',W,null);gem(0,20,4,q.team.col)},a*.13);
 }
}
function astral(q,size,x,y){
 A(x,y,size,size,()=>{
  O(0,0,18,18,T,I,2);O(0,0,12,12,U,J,2);
  radial(6,0,0,q.t*.9,()=>gem(0,-18,3,G));
  gem(0,0,11,q.team.col);glint(0,0,5+q.cast*7);
 });
}
const garden={
 worker(q){
  M(()=>streamer(-9,-6,q.team.col,.7+.19*q.bob,.7));
  wheel(0,-9,24,q.t*.54,R,6);
  lotus(0,29,1.16,R,q.cast);
  astral(q,.8,0,-5+q.bob*3);fire(0,-19,J,.84+.4*q.work);
  bell(0,33,G,.53);
 },
 melee(q){
  for(let i=-1;i<2;i++)arcBlade(i*16-4,0,1.03,i*.61+q.bob*.15,J);
  immortal(q,T,1);arcBlade(17+q.hit*4,11,.95,.5+q.hit*1.02+q.cast*.64,J);
 },
 ranged(q){
  moon(0,-1,42,-.4+.13*q.bob,J);immortal(q,U,2);
  moon(22+q.hit*11,10,21,q.t+q.cast*1.4,G);moon(-24,-1,15,-q.t,J);
 },
 heavy(q){
  for(const x of [-1,1]){paw(x*22,14+q.step*3*x,1.23,.33*x,T);tusk(x*30,25,.55,1.81*x)}
  gild('M-41 10Q-36 -17 -17 -25L15 -26Q36 -19 38 10Q0 23 -41 10Z',J,T);
  M(()=>{L(K,2,-37,6,-15,12,0,13);L(G,1.4,-37,4,-15,10,0,11)});
  for(let i=-1;i<2;i++)temples(i*17,-14+Math.abs(i)*9,i?.67:.97,q.team.mid);
  for(let i=-2;i<3;i++)gem(i*13,1-i*i*2,8,i?G:q.team.col);
  snake(30+q.hit*5,9,1.2,T,-.25-q.cast*.25,G,0);
 },
 mage(q){
  wheel(-3,-9,28,q.t*.48,U,9);pelt(q,I);streamer(-13,3,I,.1+.12*q.bob,.88);
  A(14+q.hit*6,-10-q.cast*5,1,1,()=>{
   M(()=>{
    L(K,6,6,-9,16,-20,14,-32,21,-39);L(G,3,6,-9,16,-20,14,-32,21,-39);
    L(G,3,16,-20,27,-25,30,-32);glint(21,-39,4,J);
    petal(6,-6,.74,1.2,J);
   });
   plate('M-7 -13L11 -11 18 4 16 12 8 12 -5 5Z',bone);
   gem(3,-8,5,q.team.col);L(K,2,5,-2,9,0);L(U,2,12,9,16,9);
   L(G,1.6,-4,3,6,5,18,3);crown(1,-10,J,.65);
  });
  bell(11,14,G,.77);
 },
 flyer(q){
  A(-36,2,1,1,()=>{
   M(()=>petal(0,0,1.08,.8,J));
  },-.6+.34*q.bob);
  gild('M-45 -5Q-29 8 -17 -4Q9 -32 41 -11C64 3 46 27 18 27Q-21 25 -45 -5Z',U,T,2.4);
  P('M-26 11Q6 20 48 8Q38 38 -6 23Z',I,G,1.6);
  P('M-13 5Q-28 22 -34 31Q-3 31 7 7Z',J,K,2);
  for(let i=0;i<4;i++)L(U,1.5,11+i*7,16,17+i*6,23);
  O(30,1,4,4,N,G,1.5);glint(31,0,3);
  temples(6,-12,1,T);lotus(6,-7,.75,J,q.cast);
  L(W,1.6,-27,4,-19,0,1,5,10,3);studs(18,0,3,3,1);
  M(()=>streamer(-1,-13,q.team.col,-.39+q.bob*.12,.91));
  gem(14,8,7,q.team.col);
 },
 vanguard(q){
  mirrors(q);immortal(q,'#923b81',0);
  lotus(0,39,.8,R,q.cast);petal(18,4,.92,.45+q.hit,R);gem(22,-3,5,q.team.col);
 },
 sage(q){
  wheel(0,-4,33,q.t*.44,G,8);
  for(let i=-3;i<=3;i++)arcBlade(i*7,8,.94-i*i*.021,i*(.33+q.cast*.15),i%2?J:U);
  lotus(0,34,.88,U,q.cast);
  arcBlade(0,7,1.15,q.hit*.76,G);
  astral(q,.65,0,9);gem(0,34,5,q.team.col);
 },
 warden(q){
  for(let i=-1;i<=1;i+=2)A(17*i,0,.76,.76,()=>arcBlade(0,0,1,.55+q.cast*i*.4,R));
  wings(0,-10,.84,.23-q.cast*.71,J);streamer(-7,19,R,-.2+q.bob*.11,.7);
  A(2+q.hit*6,0,1,1,()=>{
   arcBlade(0,-1,1.05,PI,J);face(0,-12,.83,T,I,q.team.col);
   M(()=>feather(12,-13,.75,.68,V));gem(0,4,7,q.team.col);
  },-.27-q.hit*.72);
 },
 titan(q){
  O(0,-7,42,42,null,'#ffe48899',1.5);
  radial(12,0,-7,q.t*.26,()=>{gem(0,-42,3.6,G);glint(0,-42,1.8,I)});
  wheel(0,-8,37,q.t*.26,F,12);
  for(let i=-2;i<3;i++)petal(i*7,-14,1.1,i*.39,G);
  M(()=>{
   for(let i=0;i<3;i++)A(17,4,1,1,()=>{
    L(K,10,0,0,15,-2,24,-14);L(G,6,0,0,15,-2,24,-14);
    L(I,1.5,1,-2,14,-4,22,-14);O(16,-4,4,3,T,G,1.5);
    O(25,-16,4,7,I,Bz,1.8);gem(25,-16,3,J);
   },-.68+i*.73-.22*q.cast);
  });
  gild('M-15 -19Q-31 3 -19 19L0 31 21 17Q31 -1 14 -18Z',G,Bz);
  M(()=>{L(T,5,14,-7,9,2,0,11);L(I,2,10,-5,1,6)});
  face(0,-18,1,G,I,Bz);crown(2,-32,q.team.col,1.16);
  L(Bz,1.5,-4,-13,3,-11,12,-13);
  M(()=>{A(16,4,1,1,()=>{L(G,5,-1,-10,-9,11);L(I,1.5,-3,-11,-10,9)});
   studs(21,-4,4,-2.7,4);L(G,2,7,11,17,9,23,1)});
  lotus(0,38,1.28,R,q.cast);gem(0,8,9,q.team.col);glow(0,7,14+q.cast*17,'#fff9b288');
 },
 seeker(q){
  M(()=>A(0,0,.97+.11*q.bob,1,()=>{
   gild('M2 0Q13 -33 48 -39Q58 -4 9 5Q46 0 31 19L20 36Q2 22 3 6Z',R,U,2.4);
   petal(8,-4,1.34,.87,V);gem(29,-19,9,q.team.col);
   O(21,13,7,9,U,I,1.6);glint(21,13,5,G);studs(11,-11,5,7,-5);
   L(I,1.5,2,-7,7,-25,18,-30);
  },-.2*q.cast));
  O(0,2,7,21,T,G,2);gem(0,-8,9,q.team.col);gem(0,11,6,G);
 },
 avatar(q){
  wheel(4,-3,32,q.t*.3,U,9);
  bird(q,U,W);
  A(-3,2,1,1,()=>{
   for(let i=-2;i<3;i++)feather(-13,9,.94,PI+.45+i*.39+q.bob*.1,i%2?V:J);
   arcBlade(0,9,.65,PI,G);
  });
  M(()=>{L(I,1.2,16,-10,29,-22,41,-20,44,-30);for(const [x,y] of [[16,-10],[29,-22],[41,-20],[44,-30]])glint(x,y,3+q.cast*2)});
  gem(1,4,9,q.team.col);crown(4,-27,G,.89);
  M(()=>L(G,1.6,9,10,18,6,22,0));
 }
};


// Fengdu: painted festival masks, hollow paper folds and articulated strings.
function mask(x,y,size,col,blank=false){
 A(x,y,size,size,()=>{
  gild('M-18 -14L-3 -21 13 -17 19 -6 15 9 5 19 -8 15 -17 5Z',I,'#dbc9b8',2.3);
  P('M-16 -12L3 -4 15 -14 4 1Z',col,null);
  if(!blank){
   P('M-13 -4L0 1 -8 5ZM6 2L15 -4 12 4Z',K,null);
   L(C,2,-5,9,4,12,10,8);gem(1,-12,4,col);
   L(R,1.7,-13,1,-8,8,-3,6);L(Bz,1.4,4,0,6,6,2,6);
   star(-6,1,2.6,J);star(11,2,2.2,J);
  }else{
   L(C,1,4,2,0,8,6,14);
   L(Bz,.85,-15,-8,-10,1,-12,6,-7,8);L(Bz,.8,16,-3,11,2,14,9);
  }
  L(I,1.5,-14,-12,-4,-17,9,-15);
 },-.09);
}
function scraps(q,n,r){
 for(let i=0;i<n;i++){
  const a=q.t*1.4+i*2*PI/n;
  A(r*cos(a),-3+r*.82*sin(a),1,1,()=>{
   plate('M-4 -8L5 -7 4 9 0 6 -4 8Z',I,1.4);L(C,1.8,-1,-5,2,-2,-1,3);
  },a);
 }
}
function chain(x,y,len,a,q){
 A(x,y,1,1,()=>{
  for(let i=0;i<len;i++)O(i*6,4*sin(i*.71+q.t*3),4.5,2.6,null,i%2?G:W,1.7);
  gem(len*6,0,5,q.team.col);
 },a);
}
function ghost(q,col,hat){
 streamer(-12,-3,col,-.39+.14*q.bob,.99);robe(q,D,col,true);
 mask(3,-16,.86,q.team.col);
 if(hat===1){
  plate('M-15 -29L-20 -47 14 -46 18 -26Z',K);L(G,2,-16,-43,10,-42);
  gem(0,-35,6,C);L(G,1.5,-19,-32,17,-30);
  M(()=>{L(F,1.3,16,-42,23,-35,20,-19);gem(20,-17,3,C)});
 }else if(hat===2){
  plate('M-19 -25L-8 -39 10 -41 20 -26Z',D);
  M(()=>{P('M6 -31L42 -41 36 -34 12 -28Z',K,G,1.4);L(G,1.4,32,-34,31,-18);gem(31,-17,3,C)});
 }else M(()=>{fire(13,-21,col,.83,.37);petal(12,-23,.79,.8,col)});
 if(hat!==1)crown(2,-29,col,.87);
 gem(1,10,7,q.team.col);
}
function platform(q,col){
 A(0,14,1,1,()=>{
  gild('M-48 -5Q-22 11 29 1L50 -12Q45 15 23 20H-29Q-45 11 -48 -5Z',col,D,2);
  L(G,2,-40,3,-24,11,25,10,44,-2);gem(0,10,6,q.team.col);
 },.05*q.bob);
}
const court={
 worker(q){
  scraps(q,5,33);ghost(q,T,1);
  A(24,3,1,1,()=>{
   plate('M-10 8L-8 -26 15 -21 11 14 0 18Z',bone);
   L(C,3,-4,-18,9,-16,-1,-5,8,-3,1,6);gem(0,13,4,G);
  },.26+.7*q.work+q.hit);
 },
 melee(q){
  M(()=>{chain(11,-12,7,-.61-q.cast*.36,q);tusk(16,-7,.77,.55)});
  ghost(q,V,1);chain(4,11,7,.22-.56*q.hit,q);
  moon(37,9-q.hit*20,13,PI,J);
 },
 ranged(q){
  A(-2,-23,1,1,()=>{
   L(K,6,-38,-10,0,-16,42,-9);L(G,2,-39,-11,0,-17,42,-10);
   for(let i=-2;i<=2;i++){const h=13+Math.abs(i)*7;L(G,1.5,i*19,-10,i*19,h);bell(i*19,h,i%2?C:F,.95)}
  },q.bob*.14-q.cast*.23);
  ghost(q,R,0);bell(23,7,J,1.37);fire(23,0,J,.83+.32*q.cast);
 },
 heavy(q){
  M(()=>{A(28,25+q.step*3,.51,.41,()=>{robe(q,D,C,true)},0)});
  L(K,9,-48,17,49,17);L(G,3,-48,17,49,17);
  plate('M-29 -19H28L30 20H-30Z',Bz);
  M(()=>{
   plate('M0 -20L-27 -18 -28 21 -11 21 -16 5Q-4 0 0 -20Z',C);
   L(G,2,-7,-15,-14,-1,-22,4,-19,19);
   mask(36,18+q.step*2,.45,J);bell(33,-6,F,.79);
  });
  plate('M-45 -31Q-13 -24 0 -44Q19 -25 44 -30L31 -17H-34Z',D);
  L(G,2,-41,-29,-31,-21,31,-21,41,-29);
  fire(0,13,J,.94);gem(0,-25,7,q.team.col);
  M(()=>{L(G,2,6,-25,11,-32,28,-29);studs(9,-18,5,5,0);L(G,2,19,0,14,12,22,18)});
 },
 mage(q){
  moon(0,-3,36,1.16,V);ghost(q,ash,0);
  A(24,1,1,1,()=>{L(K,6,0,-32,0,32);L(G,2,0,-32,0,32);bell(8,-19,J,.78)},.2+q.hit*.48);
  O(1,20,23,13,K,G,2);O(1,16,21,7,T,J,2);fire(3,16,J,.67+q.cast*.49);
 },
 flyer(q){
  M(()=>A(0,-4,1,1,()=>{
   plate('M0 -22L57 -38 44 -4 33 -7 20 28 0 12Z',V);
   for(let i=0;i<3;i++){
    const x=18+i*11,y=6-i*12;
    O(x,y,10,7,I,K,2);O(x,y,4.6,6,C,K);glint(x,y,2,J);
   }
   streamer(15,11,C,-1.13+.14*q.bob,.75);
  },.25*q.bob-q.cast*.43));
  mask(0,-5,1.04,C);gem(0,-12,9,q.team.col);
 },
 vanguard(q){
  for(const s of [-1,1])A(s*30,0,.63,.63,()=>{
   fire(0,18,V,1.8);mask(0,3+q.bob*s*5,1.06,C);tusk(1,-5,.78,.48*s);
  });
  A(0,2-q.hit*7,1,1,()=>{
   O(0,9,25,27,D,K,2);M(()=>{tusk(15,-6,1.1,.33);paw(19,15,1,.35,C)});
   O(1,6,19,16,K,F,2);fire(0,15,J,.72+q.cast*.33);
   for(let j=-2;j<=2;j++)P('M'+(j*6-2)+' -7l3 9 3 -9Z',I,null);
   gem(0,-17,10,q.team.col);
  });
 },
 sage(q){
  scraps(q,6,45);ghost(q,C,2);
  plate('M-8 -11L2 -8 13 -12 10 1 6 -2 2 6 -3 0 -6 3Z',K,1);
  L(G,1,-5,-8,1,-4,8,-7,6,-3);
  A(18,-1,1,1,()=>{
   L(K,8,0,-22,0,33);L(G,3,0,-22,0,30);
   plate('M-5 -20Q-11 -31 3 -46L6 -27 4 -20Z',C);
  },.38+q.hit*.8-q.cast*.54);
  plate('M-31 4L-9 7 4 1V27L-13 32 -31 26Z',bone);
  L(Bz,2,-13,9,-13,30);L(C,2.6,-25,11,-18,22,-8,10);
 },
 warden(q){
  A(0,-37,1,1,()=>{
   L(K,6,-39,0,37,0);L(G,2,-39,0,37,0);
  },q.bob*.1);
  M(s=>{const y=14+s*q.step*4-21*q.cast;
   L(I,1,-32,-37,-36,y);L(I,1,-21,-36,-17,-14);
   mask(-36,y,.5,R);streamer(-37,y+8,C,-1.16,.41);
  });
  ghost(q,C,0);M(()=>{O(15,-27,7,7,C,K,2);gem(15,-27,5,q.team.col)});
 },
 titan(q){
  M(()=>{
   // The crossbar rocks above the mask. Its strings follow the lifting fists.
   const y=-40+2*q.bob-4*q.cast;
   A(0,y,1,1,()=>{
    plate('M-2 -4L29 -6 48 -12 45 -3 31 1 -1 2Z',D);
    L(G,1.65,0,-2,30,-3,45,-9);gem(34,-4,4.6,C);
    L(I,1.4,42,-4,45,5);
    A(45,6,.8,.82,()=>{
     plate('M-5 -3H5L6 20 0 16 -5 22Z',bone,1.4);
     L(C,2,-2,1,2,2,-1,7,2,11);L(Bz,1.3,-4,13,3,13)
    },q.bob*.16)
   });
   L(G,1.6,34,y,36,9-q.cast*28-q.hit*9);L(I,1,21,y,24,0);
   L(I,1,7,y,16,-17-q.cast*6);
   fire(30,-16,C,1.11+.1*q.bob,.28);
   tusk(23,-3,1.41,.14);
   paw(13,20+q.step*3,1.18,.1,Bz);
   fist(36,11-q.cast*28-q.hit*9,1.22,-.23+q.cast*.96,Bz);
  });
  gild('M-30 -16L0 -24 30 -15 23 14 0 32 -24 15Z',C,D);
  M(()=>L(G,2,26,-14,17,8,0,16));
  mask(0,-14-q.cast*6,1.25,C,true);bell(0,15,C,.94);gem(0,13,8,q.team.col);
  A(0,-14-q.cast*6,1,1,()=>{
   M(()=>{
    L(Bz,1.5,6,-17,17,-12,20,1,15,11);L(C,1.8,18,-6,13,-1,16,2,12,9);
    O(21,6,2.6,3.2,C,G,1.1);L(G,1.6,21,9,21,16);gem(21,18,3.5,R)
   });
   plate('M-5 -19L6 -18 4 -5 -1 -7 -4 -4Z',C,1.2);
   L(G,1.2,-2,-15,3,-14,-1,-11,2,-9);
  });
  crown(0,-34-q.cast*6,C,1.15);
  M(()=>{studs(8,18,4,4,-3,G);L(G,1.8,30,-14,22,-2,19,4);gem(26,-9,4,J)});
  if(q.cast>.02)scraps(q,8,32+17*q.cast);
 },
 seeker(q){
  platform(q,T);A(-9,-6,.72,.72,()=>ghost(q,T,0));
  plate('M-46 -20Q-12 -53 -7 -47L27 -23Z',Bz);
  L(I,2,-38,-22,-8,-26,20,-24);L(G,2,-29,-24,-9,-44,6,-26);
  A(20,1,1,1,()=>{L(K,6,0,-43,0,41);L(G,2,0,-43,0,41);
   L(G,2,0,-39,14,-36);bell(13,-24,J,1.13);
  },.14+q.bob*.18+q.hit*.31);
 },
 avatar(q){
  // A walking festival gate. Each lantern swings on a separate chain.
  const gate=39+q.cast*5;
  O(0,-6,gate,gate,null,K,9);
  O(0,-6,gate,gate,null,R,6);
  O(0,-6,gate-3,gate-3,null,G,1.8);
  O(0,-6,gate+3,gate+3,null,'#ff8aa4',1.3);
  M(s=>{
   for(let i=0;i<3;i++){
    const a=.56+i*.51+.08*sin(q.t*1.9);
    const x=cos(a)*gate,y=-6-sin(a)*gate;
    A(x,y,1,1,()=>{
     const h=12+i*2+3*sin(q.t*2.5+i+s);
     L(G,1.45,0,0,0,h);gem(0,0,3.8,G);
     bell(0,h,i?C:F,.62);
    },.21*sin(q.t*2.9+s+i));
   }
   A(42,-15,1,1,()=>{
    plate('M-5 -4L6 -4 5 33 0 26 -6 33Z',R,1.5);
    L(G,1.5,-3,-1,4,-1,3,21,-3,21,-3,3);
    L(I,2,-2,5,2,7,-1,11,2,17);
   },-.22-.09*q.bob-q.cast*.31)
  });
  moon(2,-4,34,1.46,R);
  streamer(-6,3,V,-.56+.08*q.bob);streamer(-6,-2,T,.61-.13*q.bob);
  M(()=>{
   fire(30,-8,J,1.18+.18*q.bob,.39);
   bell(35,3,C,.85);fist(23,13-q.hit*9,.67,-.17+q.cast*.81,T);
   feather(9,-20,.84,.66,J);
  });
  mask(0,-10,1.21,C);crown(0,-27,q.team.col,1.42);bell(0,20,J,1.08);fire(0,12,J,.86);
  M(()=>{tusk(18,-19,.85,.55);L(G,1.7,23,-3,27,3,22,9);gem(22,6,4,F)});
 }
};


// Public sizes omit the rank insignia, which the HUD reserves separately.
const models=[dynasty,wild,garden,court];
const sizes={worker:.62,melee:.74,ranged:.74,heavy:.89,mage:.75,flyer:1,vanguard:.87,sage:.95,warden:.91,titan:1.18,seeker:.89,avatar:1.17};
function extent(type,air){
 const s=sizes[type],lift=air?34:0;
 return [Math.ceil(63*s),Math.ceil(96*s)+lift,Math.ceil(9*s)-lift];
}
function draw(e,time,t,team,pose){
 const {race,type,air}=e,s=sizes[type];
 const age=time-(e.lastUltimate??-30);
 const cast=age>=0&&age<.94?sin(PI*Math.sqrt(age/.94)):0;
 const q={...pose,t,cast,team,hit:Math.max(cast*.83,pose.swing)};
 const lift=air?34:0;
 const color=tone[race];
 // Accent for the source of ranged spells, independent of the impact animation.
 if(cast>0){
  O(0,-lift,35*s*cast,10*s*cast,null,team.hi,1.8);
  A(0,-lift-36*s,s,s,()=>radial(6,0,0,age*1.5,()=>{
   glint(0,-(30+20*cast),3.7*cast,color);
  }));
 }
 A(0,-lift-(39+cast*3)*s,s,s,()=>{
  models[race][type](q);
  // Team-coloured clasp keeps both sides distinct even on a small screen.
  A(0,34,1,1,()=>{
   plate('M-14 -4L0 0 14 -4 9 3 0 8 -9 3Z',team.dark,1.6);
   L(team.col,2.4,-10,-1,0,4,10,-1);gem(0,2,4.7,team.col);
  });
 });
}
Art.heroes={draw,extent};
})();
