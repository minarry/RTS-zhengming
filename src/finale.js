(() => {
'use strict';
// A painted landscape rendered once per viewport, animated with independent
// foreground cloth, atmospheric effects and a rotating celestial calendar.
// Cosmetic randomness never touches simulation state or the global RNG.
const TAU=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function sheet(w,h){
  const c=document.createElement('canvas');
  c.width=Math.round(w);c.height=Math.round(h);
  return c.getContext('2d');
}
function gradient(g,stops){
  stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));return g;
}
function glow(c,x,y,r,colors){
  c.fillStyle=gradient(c.createRadialGradient(x,y,0,x,y,r),colors);
  c.fillRect(x-r,y-r,r*2,r*2);
}
function poly(c,color,pts){
  c.beginPath();
  for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.closePath();c.fillStyle=color;c.fill();
}
// Multi-scale value noise gives the distant sunlit clouds irregular rims.
function sky(c,w,h,win,rnd){
  const buf=sheet(Math.min(w,690),Math.min(h,420));
  const W=buf.canvas.width,H=buf.canvas.height;
  const noise=Float32Array.from({length:256*432},rnd); // Maximum octave samples a 225 × 402 region.
  function sample(x,y){
    const i=Math.floor(x),j=Math.floor(y),a=i+256*j;
    const f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);
    const lo=noise[a]*(1-u)+noise[a+1]*u,hi=noise[a+256]*(1-u)+noise[a+257]*u;
    return lo*(1-v)+hi*v;
  }
  buf.fillStyle=gradient(buf.createLinearGradient(0,0,0,H*.74),win?
    ['#071729','#224049','#976d4a','#ffcb76','#fae0a5']:['#100f1d','#382331','#893338','#e86738','#f3ad70']);
  buf.fillRect(0,0,W,H);
  const img=buf.getImageData(0,0,W,H),d=img.data;
  const cool=win?[9,37,51]:[24,18,33],warm=win?[249,186,89]:[237,87,41];
  for(let y=0;y<H*.79;y++)for(let x=0;x<W;x++){
    const u=x/W,v=y/H,dx=Math.abs(u-.5);
    const a=u*10+8,b=12+v*11+dx*3;
    const n=sample(a*.6,b)+sample(a*1.8,b*3)*.51+sample(a*3,b*6)*.26+
      sample(a*8,b*10)*.14+sample(a*15,b*18)*.07;
    const fog=clamp((1.24-n)*2.7)*clamp((.75-v)*3),rim=clamp(1-Math.abs(1.14-n)*5)*.52;
    const ray=sample(100+Math.atan2((u-.5)*w/h,.6-v)*14,3)*.13;
    for(let k=0;k<3;k++){
      const p=(x+y*W)*4+k;
      d[p]=d[p]*(1-fog)+cool[k]*fog+warm[k]*(rim*fog+ray)*clamp((.68-v)*2);
    }
  }
  buf.putImageData(img,0,0);
  c.drawImage(buf.canvas,0,0,w,h);
}
// Ragged ridgelines between the brush strokes, with a fine luminous edge.
function ridge(c,pts,depth,top,bottom,rnd,edge){
  const line=[];
  function split(x,y,u,v,amount){
    if(u-x<3){line.push(u,v);return}
    const a=(x+u)/2,b=(y+v)/2+(rnd()-.5)*amount;
    split(x,y,a,b,amount*.55);split(a,b,u,v,amount*.55);
  }
  const w=c.canvas.width,h=c.canvas.height;
  line.push(pts[0]*w,pts[1]*h);
  for(let i=2;i<pts.length;i+=2)split(pts[i-2]*w,pts[i-1]*h,pts[i]*w,pts[i+1]*h,depth*h);
  const paint=gradient(c.createLinearGradient(0,Math.min(...pts.filter((_,i)=>i%2))*h,0,h*.91),[top,bottom]);
  poly(c,paint,[0,h,...line,w,h]);
  if(edge){c.strokeStyle=edge;c.lineWidth=Math.max(.65,h*.0014);c.stroke()}
  // Fine broken washes follow the direction of each slope.
  c.save();c.clip();
  const wash=random(137);
  for(let i=4;i<line.length;i+=2){
    const x=line[i],y=line[i+1],s=(y-line[i-3])/(x-line[i-4]);
    if(Math.abs(s)<.32)continue;
    const d=h*(.02+wash()*.2),k=s>0?-1:1;
    const v=x+k*d*(.14+wash()*.53),b=h*wash()*.018;
    poly(c,k*(x-w*.5)>0?'#fff0c60a':'#0104230c',[x,y,x+b,y+b,v+b,y+d,v+1,y+d*.87]);
  }
  c.restore();
  return x=>line[line.findIndex((v,i)=>i%2===0&&v>=x)+1];
}
function pagoda(c,x,y,size,win){
  c.save();c.translate(x,y);c.scale(size,size);
  const ink=win?'#132732':'#271723';
  const cliff=gradient(c.createLinearGradient(0,0,0,53),[ink,ink+'00']);
  poly(c,cliff,[-40,8,-31,4,-20,4,-18,1,17,1,22,5,35,5,45,10,24,14,18,44,2,57,-12,49,-27,23]);
  c.fillStyle=ink;c.fillRect(-14,-53,28,60);
  for(let i=0;i<3;i++){
    const v=-12-i*18,r=30-4*i;
    for(let j=-2;j<=2;j++){
      c.fillStyle=win?'#ffdb8b':'#e04d2a';c.fillRect(j*5-1,v+4,2,3);
    }
    for(const dir of [-1,1]){
      c.save();c.scale(dir,1);c.beginPath();c.moveTo(-1,v-17);
      c.quadraticCurveTo(r*.7,v+1,r,v-10);c.quadraticCurveTo(r-4,v+2,-1,v+1);
      c.fillStyle=ink;c.fill();c.restore();
    }
  }
  poly(c,ink,[-3,-62,0,-82,3,-62]);
  c.restore();
}
function landscape(w,h,win){
  const c=sheet(w,h),rnd=random(7628);
  sky(c,w,h,win,rnd);
  glow(c,w*.5,h*.38,h*.63,win?['#ffffbf','#ffd37772','#ffac3300']:['#f36c42','#bd352859','#fc421900']);
  const far=win?'#976d51':'#7f3539',fog=win?'#ffe0a6':'#ef9761',ink=win?'#04161f':'#0c0c18';
  ridge(c,[0,.29,.06,.41,.15,.28,.2,.39,.25,.34,.38,.58,.58,.55,.68,.46,.79,.3,.85,.4,.91,.25,1,.4],.074,far,fog,rnd,fog+'61');
  ridge(c,[0,.43,.14,.54,.2,.44,.28,.56,.36,.52,.46,.67,.62,.64,.72,.45,.76,.51,.84,.4,.92,.49,1,.33],.048,
    win?'#39404a':'#502330',fog,rnd,fog+'72');
  const crags=ridge(c,[0,.39,.08,.51,.16,.54,.2,.66,.31,.71,.5,.83,.7,.68,.82,.6,.88,.53,.94,.52,1,.36],.072,
    win?'#122c35':'#341c27',win?'#d69a65':'#9e4532',rnd,fog+'64');
  for(let i=0;i<150;i++){
    const x=rnd()*w,y=crags(x),s=(.006+rnd()*.021)*Math.min(h,w);
    poly(c,win?'#17303596':'#291721b0',[x-s*.4,y,x,y-s,x+s*.4,y+3]);
  }
  pagoda(c,w*.151,crags(w*.151)+h*.012,Math.min(w*.0018,h*.0016),win);
  pagoda(c,w*.865,crags(w*.865)+h*.01,Math.min(w*.0013,h*.001),win);
  for(const x of [.08,.11,.19,.74,.81,.9]){
    c.save();c.translate(x*w,(.62+rnd()*.084)*h);c.scale(.24*w,.04*h);
    glow(c,0,0,1,[fog+'30',fog+'00']);
    c.restore();
  }
  ridge(c,[0,.59,.13,.75,.24,.73,.35,.82,.5,.91,.64,.78,.81,.7,.87,.75,1,.48],.058,ink,win?'#2b4243':'#51212c',rnd,fog+'61');
  ridge(c,[0,.7,.08,.75,.18,.84,.29,.85,.45,.98,.6,.92,.73,.94,.85,.79,.9,.81,1,.64],.068,ink,ink,rnd,fog+'42');
  // Translucent ink leaves the headline legible against clouds of either palette.
  c.save();c.translate(w*.5,h*.538);c.scale(Math.max(w*.49,h*.52),h*.45);
  glow(c,0,0,1,[ink+'fd',ink+'cb',ink+'00']);c.restore();
  c.fillStyle=gradient(c.createLinearGradient(0,h*.62,0,h*.96),[ink+'00',ink+'b8',ink]);
  c.fillRect(0,h*.62,w,h*.38);
  return c.canvas;
}
function sun(c,w,h,win,t){
  const r=Math.min(h*.091,w*.144),gold=win?'#ffda86':'#ff8c58',p=clamp((t-.78)/.67);
  c.save();c.translate(w*.5,h*.26);c.scale(r/100,r/100);
  glow(c,0,0,300,win?['#ffffc9','#ffce5691','#ffbb0800']:['#f1b386','#ff591868','#da120000']);
  c.save();c.rotate(t*.048);
  for(let i=0;i<72;i++){
    c.rotate(TAU/72);
    const len=i%9===0?195:i%3===0?157:135;
    poly(c,gold+'df',[-1,126,0,len,1,126]);
    if(i%9===0)poly(c,gold,[-4,160,0,148,4,160,0,172]);
  }
  c.restore();
  for(const radius of [106,119,149,202]){
    c.beginPath();
    c.arc(0,0,radius,win?0:.3+t*.24,win?TAU:5.3+t*.24);
    c.strokeStyle=gold+(radius>119?'67':'cb');c.lineWidth=radius===106?2:1;
    c.stroke();
  }
  c.beginPath();c.arc(0,0,98,0,TAU);
  c.fillStyle=gradient(c.createLinearGradient(0,-100,0,100),win?
    ['#fff397','#fffed9','#efb256']:['#200f1a','#251623','#47111d']);
  c.fill();c.strokeStyle=win?'#fffde1':'#ffbe88';c.lineWidth=2.7;c.stroke();
  if(!win){
    c.strokeStyle='#e45032';c.lineWidth=1;
    c.beginPath();c.moveTo(46,-91);c.lineTo(27,-78);c.lineTo(34,-67);c.lineTo(9,-41);
    c.moveTo(-77,52);c.lineTo(-55,38);c.lineTo(-59,27);c.lineTo(-47,12);c.stroke();
  }
  if(p>0&&p<1){
    c.beginPath();c.arc(0,0,99+340*(1-(1-p)**3),0,TAU);
    c.strokeStyle=gold;c.globalAlpha=.72*(1-p);c.lineWidth=3*(1-p);c.stroke();
  }
  c.restore();
}
// Horizontal silk bands deform along the same wind field as the fluttering tails.
function banner(c,w,h,win,t,side,scale,offset){
  const k=scale*Math.min(h*.0021,w*.00225);
  c.save();c.translate(side<0?offset*w:w*(1-offset),h*1.01);c.scale(k*-side,k);
  c.rotate(win?.12:.25);
  const ink=win?'#0e2933':'#170f19',light=win?'#edb562':'#c04e38';
  poly(c,ink,[-2,24,-1.6,-176,1.3,-176,2,24]);
  poly(c,light,[0,-189,2.4,-176,0,-170,-2.4,-176]);
  c.translate(0,-168);
  const wave=x=>Math.sin(x*.083-4*t+offset*10)*5.2*Math.min(1,x/24)+x*(win?-.01:.37);
  const lengths=win?[112,98,124]:[80,71,100];
  for(let i=0;i<3;i++){
    const pts=[];
    const height=[3,38,3][i],y=[0,6,47][i];
    for(let x=0;x<=lengths[i];x+=2)pts.push(-x,wave(x)+y);
    for(let x=lengths[i];x>=0;x-=2){
      const torn=win?0:-Math.abs(Math.sin(x*5)*Math.cos(x*7))*x*(i===1?.16:.017);
      pts.push(-x,wave(x)+y+height*(1-(x/lengths[i])**(i===1?6:2))+torn);
    }
    poly(c,i===1?ink:light,pts);
    if(i===1){
      c.strokeStyle=light+'bc';c.lineWidth=.63;c.stroke();
      for(let x=1;x<lengths[i]-15;x+=2){
        const v=wave(x),shade=(.5+.5*Math.cos(x*.083-4*t+offset*10));
        c.fillStyle=win?'#78aaac':'#ce5238';c.globalAlpha=shade*.21;
        c.fillRect(-x-2,v+y+1,2,height-5);
      }
      c.globalAlpha=1;
    }
  }
  c.translate(-22,24+wave(22));c.rotate(win?.07:-.4);
  poly(c,light,[0,-11,7,0,0,11,-7,0]);poly(c,ink,[0,-7,4,0,0,7,-4,0]);poly(c,light,[0,-3,2,0,0,3,-2,0]);
  c.restore();
}
function motion(c,w,h,win,t){
  const rnd=random(623);
  if(win){
    // A flight starting on the distant ridge.
    for(let i=0;i<11;i++){
      const x=w*(.11+rnd()*.21+t*.036),y=h*(.16+rnd()*.16-t*.035),s=(.005+rnd()*.013)*Math.min(h,w);
      const a=Math.sin(t*6+i*4)*.62;
      c.save();c.translate(x,y);c.scale(s,s);c.rotate(-.24);
      poly(c,'#0a151ef0',[-1,-a,-.36,-a*.6,0,0,.33,-a*.72,1,-a-.12,.41,-a*.36,0,.17,-.55,-a*.47]);
      c.restore();
    }
  }else{
    c.beginPath();
    for(let i=0;i<245;i++){
      const x=(rnd()*1.3-(t*.26)%1+.95)%1.3*w-w*.05,y=((rnd()+t*.84)%1.1-.1)*h;
      c.moveTo(x,y);c.lineTo(x-h*.013,y+h*.042);
    }
    c.strokeStyle='#abd9ff37';c.lineWidth=.8;c.stroke();
  }
  c.save();c.globalCompositeOperation='lighter';
  const n=win?175:103;
  for(let i=0;i<n;i++){
    const a=rnd(),b=rnd(),speed=.4+rnd(),v=(t*.12*speed+b)%1;
    const x=(a+.022*Math.sin(i+t*speed*2))*w,y=h*(1-v);
    const r=h*(.0005+rnd()**3*.0026);
    c.globalAlpha=clamp(.45+.4*Math.sin(10*speed*t+i))*Math.sin(v*Math.PI);
    if(i%7===0)glow(c,x,y,r*5,win?['#ffb217','#ffc71600']:['#ff3f0f','#ff2f0900']);
    poly(c,win?'#ffdb7e':'#fd5424',[x-r,y+r,x+r*.33,y-r*2.7,x+r,y-r*.3,x-r*.6,y+r*2]);
  }
  c.restore();
}
function play(container,{win,race,caption,onDone}){
  const root=document.createElement('div'),title=win?'大获全胜':'兵败沙场';
  root.className='lastStand'+(win?'':' fallen');
  root.innerHTML='<canvas aria-hidden="true"></canvas><div class="lastCrest">'+crest(race)+'</div>'+
    '<div class="lastWord" role="heading" aria-level="2" aria-label="'+title+'">'+
    Array.from(title,x=>'<span aria-hidden="true">'+x+'</span>').join('')+'</div>'+
    '<div class="lastReason"><i></i><b></b><i></i></div>'+
    '<button type="button" class="lastSkip">点击跳过</button><div class="lastScreen"></div>';
  const reason=root.querySelector('.lastReason'),word=root.querySelector('.lastWord');
  const screen=root.querySelector('.lastScreen'),sigil=root.querySelector('.lastCrest');
  reason.querySelector('b').textContent=caption||'';
  container.append(root);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration=reduced?1.6:3.3,canvas=root.querySelector('canvas'),c=canvas.getContext('2d');
  let bg,frame,timer,closed=false;
  function dispose(){
    if(closed)return;
    closed=true;cancelAnimationFrame(frame);clearTimeout(timer);
    window.removeEventListener('keydown',key,true);
    window.removeEventListener('resize',resize);
    root.removeEventListener('click',skip);root.remove();
    bg=null;
  }
  function done(skipped){
    if(closed)return;
    dispose();onDone(skipped);
  }
  function skip(e){
    e.stopPropagation();e.preventDefault();done(true);
  }
  function key(e){
    if([' ','Enter','Escape'].includes(e.key)){
      if(!e.repeat)skip(e);
      else e.stopImmediatePropagation();
    }
  }
  function resize(){
    if(!c)return;
    const W=root.clientWidth||innerWidth,H=root.clientHeight||innerHeight;
    const ratio=Math.min(window.devicePixelRatio||1,1920/W,1200/H);
    canvas.width=Math.max(2,W*ratio);canvas.height=Math.max(2,H*ratio);
    bg=landscape(canvas.width,canvas.height,win);
    if(reduced)draw(2);
  }
  function draw(t){
    const w=canvas.width,h=canvas.height;
    const beat=t<.8?0:Math.exp((.8-t)*10),zoom=(1-clamp(t/3.5))**2*.063+beat*.019;
    if(c){
      c.drawImage(bg,-w*zoom*.5,-h*zoom*.5,w*(1+zoom),h*(1+zoom));
      sun(c,w,h,win,t);
      banner(c,w,h,win,t,-1,.65,.18);
      banner(c,w,h,win,t,1,.73,.16);
      banner(c,w,h,win,t,-1,1,.09);
      banner(c,w,h,win,t,1,.99,.069);
      motion(c,w,h,win,t);
      if(beat>.01){
        c.save();c.globalAlpha=beat*.36;c.fillStyle=win?'#ffef97':'#ca3734';c.fillRect(0,0,w,h);c.restore();
      }
    }
    sigil.style.opacity=clamp((t-.24)/.35);
    for(let i=0;i<4;i++){
      const glyph=word.children[i],a=clamp((t-.53-.046*i)/.22),z=(1-a)**2;
      glyph.style.opacity=a;
      glyph.style.transform='translateY('+(win?z*-.26:z*-.42)+'em) scale('+(1+z*.9+beat*.025)+')';
    }
    reason.style.opacity=clamp((t-.99)/.43);
    screen.style.opacity=Math.max(1-clamp(t/.42),clamp((t-3.04)/.26));
  }
  function animate(now){
    if(closed)return;
    const t=Math.max(0,(now-start)/1000);
    if(t>=duration||!root.isConnected)return done(false);
    draw(t);
    frame=requestAnimationFrame(animate);
  }
  root.addEventListener('click',skip);
  window.addEventListener('keydown',key,true);
  window.addEventListener('resize',resize);
  // An independent timer also closes the scene if the tab stops producing frames.
  const start=performance.now();
  timer=setTimeout(()=>done(false),duration*1000);
  resize();
  if(!reduced)animate(start);
  root.querySelector('button').focus({preventScroll:true});
  return dispose;
}
globalThis.BattleFinale={play};
})();
