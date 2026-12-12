// Visual vocabulary for the four realms. Runs in projected space at attack origin.
(() => {
  'use strict';
  const PI=Math.PI,T=PI*2,{sin,cos}=Math;
  const tint=['#ffe7a1','#ff833d','#71efff','#cc93ff'];
  function line(c,color,w,...points){
    c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  function oval(c,x,y,a,b,color,edge,w=1){
    c.beginPath();c.ellipse(x,y,a,b,0,0,T);
    if(color){c.fillStyle=color;c.fill()}
    if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke()}
  }
  // Paths are a fixed set of local shapes. Move them with the context so
  // even a large battle never creates cache entries per frame or per unit.
  const glyphs=new Map();
  function glyph(c,d,fill,stroke,w=1){
    let path=glyphs.get(d);
    if(!path){path=new Path2D(d);glyphs.set(d,path)}
    if(fill){c.fillStyle=fill;c.fill(path)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(path)}
  }
  function glow(c,x,y,size,col){
    const g=c.createRadialGradient(x,y,0,x,y,size);
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
    oval(c,x,y,size,size,g)
  }
  function earth(c,x,y,u,col,crack=false,scale=1){
    c.save();c.translate(x,y);
    c.globalAlpha*=1-u;
    const r=(14+u*58)*scale;
    oval(c,0,0,r,r*.46,col+'28',col,2.6);
    for(let i=0;i<8;i++){
      const a=i*PI*.25,dx=cos(a)*r,dy=sin(a)*r*.46;
      if(crack)line(c,'#562c23',2,dx*.2,dy*.19,dx*.53+5,dy*.62,dx*.72,dy*.7+2,dx,dy);
      line(c,col,1.8,dx*.46,dy*.46,dx*.66+1,dy*.63,dx,dy);
      oval(c,dx,dy-sin(u*PI)*(5+i%4*4),2.2,2,crack?'#824831':col)
    }
    c.restore()
  }
  function strike(c,f,u,dx,dy){
    // Directed casts retain their school’s projectile. A lightning bounce
    // always starts on the previous target, independent of the caster's weapon.
    const castAttack=({
      shot:['volley','b_seeker','swords','lantern'],
      shatter:['siege','boulder','swords','mist'],
      blast:['comet','flame','comet','lantern'],
      execute:['lance','pounce','s_warden','verdict']
    })[f.kind]?.[f.race];
    const a=f.attack||(f.kind==='chain'?'lightning':castAttack)||'petal';
    const start=f.air?-54:f.unit==='tower'?-86:f.unit==='base'?-64:-25,end=dy-(f.targetAir?52:22);
    const col=tint[f.race]||tint[0],v=f.secondary ? .66 : 1;
    const angle=Math.atan2(end-start,dx),len=Math.hypot(dx,end-start);
    c.lineCap='round';c.lineJoin='round';c.globalAlpha*=v;
    const glide=(q,arc,fn,bias=0)=>{
      if(q<0||q>1)return;
      c.save();c.translate(dx*q,start+(end-start)*q-Math.sin(q*PI)*arc+bias);
      c.rotate(Math.atan2(end-start-Math.cos(q*PI)*PI*arc,dx));fn();c.restore()
    };
    function bolt(){
      line(c,'#41251b',3.6,-22,0,3,0);line(c,'#ffd782',1.5,-22,-.5,2,-.5);
      glyph(c,'M6 0L-2 -3L-1 3Z M-13 0L-21 -3L-20 3Z','#fff9c8','#795337',.8);
    }
    function slash(color,count=1){
      c.save();c.translate(dx,end);c.rotate(angle-.75+u*.65);c.globalAlpha*=sin(PI*u);
      for(let i=0;i<count;i++){
        c.save();c.translate((i-(count-1)/2)*5,0);
        glyph(c,'M-6 -26Q18 -4 -6 27Q7 0 -6 -26',color,'#ffffd1',.75);c.restore()
      }
      c.restore()
    }
    function shards(x,y,q,color,n=6){
      c.save();c.translate(x,y);c.globalAlpha*=1-q;
      for(let i=0;i<n;i++){
        const b=i*T/n+.35,r=9+q*(i%2?17:29);
        line(c,color,2.3,r*cos(b),r*sin(b)*.75,(r+6)*cos(b),(r+6)*sin(b)*.75)
      }
      c.restore()
    }
    switch(a){
      case 'h_warden': {
        // A broad steel edge sweeps across the front line.
        c.translate(dx,end);c.rotate(angle+1.05-2.1*u);
        c.globalAlpha*=sin(PI*u);
        glyph(c,'M-23 -31Q33 -21 -3 36Q17 -8 -23 -31','#5dcce5bd','#fbffe8',1.1);
        glyph(c,'M-17 -36Q44 -20 0 38Q29 -15 -17 -36','#ffe386','#ffffde',1.2);
        shards(3,0,u,'#fcaf45',5);break
      }
      case 'h_titan': {
        // The mechanism locks, then drives a brass ram into the ground.
        const drop=Math.max(0,1-u*2.8);
        if(u>.31)earth(c,dx,dy,(u-.31)/.69,'#ffbf45',true,.9);
        c.translate(dx,end-42*drop);c.globalAlpha*=Math.min(1,(1-u)*1.8);
        glow(c,0,0,27,'#ffae36cd');
        glyph(c,'M-15 -20L-9 -18V-2L0 5L9 -2V-18L15 -20V2L0 12L-15 2Z','#bd681f','#fff2b5',1.5);
        glyph(c,'M-6 -27L0 -30L6 -27V-5L0 0L-6 -5Z','#fff2ba','#ffb842',1.5);
        if(!drop)shards(0,2,(u-.35)/.65,'#ffec9c');
        break
      }
      case 'h_seeker':
        glide(u,5,()=>{
          line(c,'#fff0a8bb',2,-7,0,-18,-4,-34,sin(11*u)*4);
          line(c,'#7cebd6b8',2,-7,0,-16,4,-28,1+cos(11*u)*4);
          glyph(c,'M9 0L-8 -8L-6 0L-8 8Z','#41a6aa','#ffdf81',1.3);
          line(c,'#fffccc',1.5,-9,0,11,0)
        });break;
      case 'h_avatar': {
        const q=u*1.33;
        glide(q,16,()=>{
          glow(c,0,0,23,'#ff9e3ac9');
          glyph(c,'M8 -2L3 -6L-7 -6L-29 -13L-17 -5L-41 0L-20 3L-25 10L-8 7L3 6Z','#f6671acc','#ffdb6d');
          glyph(c,'M10 0L4 -4L-9 -4L-24 0L-9 4L4 4Z','#fff7be','#ffb03b',1.4);
          line(c,'#609d94',2,-4,-4,-4,4)
        });
        if(u>.58){
          const t=(u-.58)/.42;
          if(!f.targetAir)earth(c,dx,dy,t,'#ffad4c',false,.83);
          glow(c,dx,end,32-12*t,'#ffaf36b6');shards(dx,end,t,'#fff0a4',8)
        }
        break
      }
      case 'b_warden': {
        // Opposed jaws close a few frames apart.
        c.translate(dx,end);c.rotate(angle-.32);c.globalAlpha*=sin(PI*u);
        for(const side of [-1,1]){
          const gap=2+17*Math.abs(u-.51-side*.07);
          c.save();c.scale(1,side);c.translate(0,-gap);
          glyph(c,'M-20 -14Q4 -10 18 -14L13 1L7 -8L3 -2L0 -8L-5 -3L-8 -8L-12 3Z',
            side>0?'#ff7248':'#ffcf88','#fff4cb',1.2);
          c.restore()
        }
        break
      }
      case 'b_titan': {
        // Black sun with a travelling crescent of exposed fire.
        c.translate(dx,end);c.globalAlpha*=sin(PI*u)**.55;
        glow(c,0,0,34,'#fa5a26');
        oval(c,0,0,16,16,'#ffae22','#ffebad',1.6);
        oval(c,15*(.55-u),-3,14,14,'#38192c','#ff7934',1.2);
        c.rotate(-1.6*u);
        for(let i=0;i<7;i++){
          c.rotate(T/7);
          glyph(c,'M17 -4L25 -8L19 0Z','#ffd674')
        }
        break
      }
      case 'b_seeker':
        glide(u,22,()=>{
          for(let i=1;i<=5;i++)oval(c,-i*6,sin(i*2.7+u*9)*i*1.2,2,1.5,'#f5c668cc');
          glyph(c,'M10 0Q3 -7 -14 -6L-7 -1L-16 4L-5 4Z','#703634','#ffd576',1.6);
          line(c,'#ffb839',1.4,-4,-4,-3,3);
          line(c,'#fff4a8',1.6,3,0,10,0)
        });
        if(u>.62)earth(c,dx,f.targetAir?end:dy,(u-.62)/.38,'#edbb68',false,.43);
        break;
      case 'b_avatar': {
        const wave=sin(u*10)*7;
        glide(u,f.secondary?19:11,()=>{
          if(!f.secondary)glow(c,0,0,17,'#abff39b5');
          glyph(c,'M10 0Q-2 -13 -15 -5Q-29 4 -39 -2Q-30 10 -15 3Q-3 13 10 0',
            '#5fa225','#cfff69',1.2);
          oval(c,2,-2,2.4,1.5,'#fff8ad');
          for(let i=1;i<4;i++)oval(c,-7*i,6+sin(u*14+i)*i*3,2,2,'#d3ff77bb')
        },wave*sin(u*PI));break
      }
      case 's_warden': {
        // A thrust and two translucent afterimages pierce the same point.
        c.translate(dx,end);c.rotate(angle);
        const offset=(u-.64)*44;
        c.globalAlpha*=sin(PI*u)**.61;
        for(let i=-1;i<=1;i++){
          c.save();c.translate(offset,0);c.rotate(i*.28);
          glyph(c,'M20 0L3 -3L-33 -1L-53 0L-33 1L3 3Z',i?'#70e9ff8c':'#f6fff8',i?'#bafffc':'#4fdcf7');
          line(c,'#ffec91',1.4,-18,-5,-18,5);c.restore()
        }
        break
      }
      case 's_titan': {
        // The lotus above the target unfolds, with the matching seal at the caster.
        c.globalAlpha*=sin(PI*u)**.7;
        oval(c,0,-24,22+8*u,27+8*u,null,'#ffe795c7',2);
        c.translate(dx,end);c.scale(.55+.6*u,.55+.6*u);
        glow(c,0,0,33,'#ffcc4fda');
        for(let i=-2;i<=2;i++){
          c.save();c.translate(0,10);c.rotate(i*(.31+.43*u));
          glyph(c,'M0 0Q-15 -12 0 -33Q15 -12 0 0',i?'#febc55b2':'#fffacbe6','#fffccb',1.3);
          c.restore()
        }
        oval(c,0,11,17,4,'#ffa124','#fff9b0',1.5);
        break
      }
      case 's_seeker': {
        // Leave a trail of dream pollen behind the beating wings.
        const wave=sin(PI*u)*cos(u*9)*8;
        glide(u,18,()=>{
          for(let i=1;i<6;i++)oval(c,-i*6,sin(i*2.5+10*u)*i*1.8,1.7,1.7,i%2?'#fff9a5':'#f0befe');
          glow(c,0,0,19,'#72ecd9d0');
          c.scale(1,.28+.7*Math.abs(cos(12*u)));
          glyph(c,'M1 0Q8 -15 6 -16Q-8 -15 -4 -5Q-15 -11 -9 -2L0 0 M1 0Q8 15 6 16Q-8 15 -4 5Q-15 11 -9 2Z',
            '#ffbcfa','#fcffeb',1.2);
          line(c,'#fff79e',2,-5,0,5,0)
        },wave);break
      }
      case 'g_warden': {
        // Three red threads pull a puppet cross into place.
        const span=Math.min(1,u*2.6),x=dx*span,y=start+(end-start)*span;
        c.globalAlpha*=sin(PI*u)**.62;
        for(let j=-1;j<=1;j++){
          const ex=x+j*8,ey=y-15+j*3;
          const bend=sin(PI*span)*12+j*5;
          line(c,'#651b49',2.6,0,start,x*.4,start+(y-start)*.4+bend,ex,ey);
          line(c,'#ff8d91',1.1,0,start,x*.4,start+(y-start)*.4+bend,ex,ey,ex+j*2,y+14);
          oval(c,ex+j*2,y+14,2.4,2.4,'#ec4767','#feeac1')
        }
        line(c,'#ffdda6',3,x-13,y-20,x+13,y-10);
        line(c,'#ffe8d0',2,x+4,y-23,x-4,y-7);break
      }
      case 'g_titan':
        c.translate(dx,end);c.rotate(.16-u*.4);c.globalAlpha*=sin(PI*u)**.65;
        glow(c,0,0,29,'#e32e63dc');
        glyph(c,'M-14 -13Q0 -22 14 -13L12 6L0 17L-12 6Z','#34283f','#f1dfaf',1.6);
        glyph(c,'M-14 -13Q0 -22 14 -13L12 6L0 17L-1 8L5 1L-3 -4L4 -9L1 -16L-12 -6Z','#ffefd6');
        line(c,'#ff365c',2.3,2,-16,-3,-6,4,-1,-1,7,0,16);
        if(u>.4)shards(0,0,(u-.4)/.6,'#ffe4a4',7);
        break;
      case 'g_seeker': {
        // Outgoing boat wake followed by a green soul returning upstream.
        const q=Math.min(1,u*2.45);
        c.globalAlpha*=sin(PI*u)**.55;
        c.save();c.translate(0,start);c.rotate(angle);c.scale(Math.max(.001,q*len/100),1);
        glyph(c,'M0 -1Q23 16 49 0T100 0Q80 -8 50 5T0 -1','#632f75cc','#d6b7f9',1.1);
        c.restore();
        glide(1-(u-.38)/.62,-13,()=>{
          glow(c,0,0,17,'#6cffd6cc');
          glyph(c,'M-8 0Q-7 -11 5 -4Q10 -1 18 -6Q-1 15 -8 0','#87f6c3','#eaffd2')
        });
        break
      }
      case 'g_avatar':
        glide(u,23,()=>{
          glow(c,0,0,21,'#e34172b8');
          glyph(c,'M-31 -4L-16 -10L-10 -20Q22 0 -13 17L-8 8L-28 10L-16 1Z','#301a41','#cf82ff',1.2);
          glyph(c,'M-10 -20Q23 -4 -13 17Q9 -1 -10 -20','#ffa5b1','#fff3c3');
          oval(c,-7,-1,3.4,1.7,'#ff4052','#ffbd94')
        });
        if(u>.56)shards(dx,end,(u-.56)/.44,'#f95977',5);break;
      case 'hammer':case 'wall':case 'shell':
        slash(a==='shell'?'#b4ffea':'#ffe7a1');
        if(a==='wall'&&u>.3)shards(dx,end,(u-.3)/.7,'#ffd675',5);
        if(a==='shell')oval(c,dx,end,15*u,15*u,null,'#adfffb98',2);
        if(a!=='hammer')earth(c,dx,dy,u,col,false,.46);break;
      case 'lance':case 'pounce':case 'claw':case 'swarm':
        if(f.empowered)for(let i=-1;i<=1;i++)line(c,col+'cc',2.5,dx*u*.7,start+i*7+(end-start)*u*.7,dx,end+i*4);
        if(a==='swarm'){
          for(let j=0;j<3;j++){
            const q=clamp(u*1.34-.17*j);
            line(c,'#f574c4',2,dx-10+j*6,end-11+6*j,dx-10+j*6+q*19,end-19+6*j);
          }
        }else slash(a==='lance'?'#fff1a4':'#ff7942',a==='lance'?1:3);
        break;
      case 'blade':case 'paper':case 'procession':
        slash(a==='blade'?'#66fcff':a==='paper'?'#fff5ce':'#ff4366',2);
        if(a==='procession')earth(c,dx,dy,u,'#ec4e63',false,.8);break;
      case 'volley':case 'rain':
        glide(u*1.25,a==='rain'?30:10,bolt,-2);
        glide((u-.2)*1.25,a==='rain'?20:8,bolt,3);break;
      case 'spine':
        glide(u,9,()=>glyph(c,'M8 0L-12 -3L-9 0L-12 3Z','#ffda95','#4e261f',1.5));break;
      case 'sea':case 'tide':
        for(let i=0;i<3;i++)glide(u,16,()=>{
          c.translate(-i*11,0);c.scale(.8-i*.12,.8-i*.12);
          glyph(c,'M-8 -20Q19 0 -8 20Q2 0 -8 -20','#83e8ffe0','#e5ffff',1.5)
        });
        if(u>.53)earth(c,dx,dy,(u-.53)/.47,'#86efff',false,.85);break;
      case 'boulder':case 'siege':{
        const lava=a==='boulder';
        glide(u,Math.min(83,24+len*.2),()=>{
          if(lava){glow(c,0,0,20,'#ff794dc9');glyph(c,'M0 -6L-27 -8L-16 -2L-38 0L-7 7Z','#fb671d')}
          c.rotate(7*u);
          glyph(c,'M-8 0L-4 -8L4 -7L9 -1L4 7L-5 6Z',lava?'#b93b28':'#58636a','#271f22',1.5);
          line(c,lava?'#ffc853':'#c8d4d7',2,-6,-1,-2,-5,4,-4);
        });
        if(u>.68)earth(c,dx,dy,(u-.68)/.32,'#ffb551',true,.7);break
      }
      case 'quake':earth(c,dx,dy,u,'#ffb84c',true,1.12);break;
      case 'comet':
        glow(c,dx,end,20,'#ffce71aa');
        line(c,'#ffffb7a8',4,dx+46*(1-u),end-120*(1-u),dx+29*(1-u),end-76*(1-u));
        glow(c,dx+29*(1-u),end-76*(1-u),21,'#ffab33');oval(c,dx+29*(1-u),end-76*(1-u),5,5,'#fff5cc');break;
      case 's_avatar':case 'lightning':case 'prism':case 'eyes':{
        c.globalAlpha*=sin(u*PI)**.5;
        const star=a==='s_avatar',arc=star||a==='lightning';
        const pts=[0,start];
        for(let i=1;i<8;i++)pts.push(dx*i/8+(arc?sin(i*7+u*8)*7:0),start+(end-start)*i/8+(arc?cos(i*4+u*8)*10:0));
        pts.push(dx,end);
        const ray=f.kind==='chain'?['#ffdd74','#ff7940','#52deff','#ec6bd9'][f.race]:
          a==='eyes'?'#fa658e':a==='prism'?'#d895ff':star?'#8789ff':'#52deff';
        line(c,ray+'50',8,...pts);line(c,ray,3.3,...pts);line(c,'#f4ffed',1.4,...pts);
        glow(c,dx,end,14,ray);
        if(star){
          if(!f.secondary){
            oval(c,0,start,17+3*u,17+3*u,null,'#7bf6fb',1.6);
            for(let i=1;i<4;i++)oval(c,pts[i*4],pts[i*4+1],3,3,'#fff394','#b3fbff');
          }
          c.translate(dx,end);c.rotate(u*PI);
          glyph(c,'M0 -17L3 -3L14 0L3 3L0 17L-3 3L-14 0L-3 -3Z','#fff8ab','#fffef6')
        }
        break
      }
      case 'moon':
        glide(u,28,()=>{
          glow(c,0,0,18,'#88fbff');c.rotate(u*T);
          glyph(c,'M6 -10A11 11 0 1 0 6 10Q-6 -1 6 -10','#fdf9aa','#ffffff',1.4)
        });break;
      case 'swords':
        glide(u,9,()=>{
          line(c,'#67f5ff92',5,-36,0,0,0);
          glyph(c,'M9 0L3 -2L-11 -2L-12 2L3 2Z','#eeffff','#55e6ec',1);
          line(c,'#ffcc66',2.2,-12,-5,-12,5);line(c,'#fff7cc',2,-16,0,-11,0)
        });break;
      case 'chain':{
        c.save();c.translate(0,start);c.rotate(angle);
        const span=len*sin(PI*(u**.59));
        for(let j=0;j<span;j+=7)oval(c,j,sin(j/Math.max(span,1)*PI)*4,4.7,j%2?2.6:1.3,null,j%2?'#dbc8fc':'#584059',2);
        c.translate(span,0);glyph(c,'M0 -6l8 6 -8 6Z','#ffbcd0','#433745');c.restore();break
      }
      case 'verdict':
        c.save();c.globalAlpha*=sin(u*PI);c.translate(dx,end);c.rotate(-.18);
        glow(c,0,0,30,'#f62954df');c.strokeStyle='#f87977';c.lineWidth=2;c.strokeRect(-14,-14,28,28);
        line(c,'#ffe4b8',3,-8,-3,-1,6,10,-8);
        for(let i=0;i<6;i++)oval(c,sin(i*8)*(12+12*u),cos(i*8)*(14+12*u),2,1.7,'#b51c2b');
        c.restore();break;
      case 'mist':
        for(let i=0;i<6;i++){
          const q=Math.min(1,u+i*.04);
          glow(c,dx*q+sin(i*9)*8,start+(end-start)*q+cos(i*9)*9,10+q*12,'#8fffd1af')
        }break;
      case 'flame':case 'foxfire':case 'venom':case 'lantern':case 'balm':case 'petal':{
        const fire=a==='flame'||a==='foxfire',tone=({flame:'#ff862b',foxfire:'#ff72b9',venom:'#c5f446',lantern:'#be70ff',balm:'#62ecad',petal:'#ffc7ea'})[a];
        for(let j=4;j>=0;j--)glide(u-j*.052,fire?6:22,()=>{
          const r=fire?10-j:7-j;
          glow(c,0,0,2.2*r,tone+'c4');oval(c,0,0,r*.79,r*.57,tone+'bc');
          if(!j)glyph(c,'M-12 0Q6 -10 6 0Q3 6 -12 0','#fffbc1')
        },sin(u*12+j*.6)*3);break
      }
      default:slash(col)
    }
  }
  // Each hero has a motif and a secondary movement. The key is the unit type,
  // not the damage category: two executions can have different performances.
  const designs=[
    {worker:'walls',melee:'gates',ranged:'salvo',vanguard:'lance',heavy:'meteor',mage:'spring',flyer:'fleet',sage:'dipper',warden:'palisade',titan:'hammer',seeker:'wind',avatar:'dragon'},
    {worker:'rift',melee:'pack',ranged:'spines',vanguard:'jaws',heavy:'thunder',mage:'tails',flyer:'phoenix',sage:'eruption',warden:'hunt',titan:'eclipse',seeker:'sand',avatar:'hydra'},
    {worker:'petals',melee:'rainbow',ranged:'moon',vanguard:'mirror',heavy:'mountains',mage:'bolts',flyer:'tide',sage:'sword',warden:'blossom',titan:'lotus',seeker:'butterfly',avatar:'nova'},
    {worker:'paper',melee:'chains',ranged:'lamps',vanguard:'hunger',heavy:'procession',mage:'thread',flyer:'eyes',sage:'book',warden:'strings',titan:'mask',seeker:'ferry',avatar:'night'}
  ];
  const sun='#fff3b5',jade='#8cfff2',rose='#ff5578',violet='#b599ff',lava='#ff8837';
  const pulse=u=>Math.max(0,sin(PI*u));
  const clamp=x=>Math.max(0,Math.min(1,x));
  function put(c,x,y,a,s,fn){
    c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);fn();c.restore()
  }
  function star(c,x,y,s,col,a=0){
    put(c,x,y,a,s,()=>glyph(c,'M0 -1L.19 -.19L.86 0L.19 .19L0 1L-.19 .19L-.86 0L-.19 -.19Z',col))
  }
  function blade(c,x,y,s,a,col){
    put(c,x,y,a,s,()=>{
      glyph(c,'M0 0L-5 -15L-3 -51H3L5 -15Z',col,'#fffbd3',1.25);
      line(c,'#ffffff',1.6,0,-4,0,-48);
      glyph(c,'M-13 -55L-3 -53L0 -59L3 -53L13 -55L9 -48H-9Z','#f99235',sun,1.5);
      line(c,sun,3,0,-54,0,-66)
    })
  }
  function flame(c,x,y,s,a,col){
    put(c,x,y,a,s,()=>{
      glyph(c,'M0 0Q-14 -8 -7 -22L-5 -15Q-6 -25 4 -33Q1 -17 7 -17L10 -22Q15 -5 0 0Z',col,sun,1.2);
      glyph(c,'M0 0Q-6 -6 1 -16Q7 -4 0 0Z',sun)
    })
  }
  function lamp(c,x,y,s,a,col){
    put(c,x,y,a,s,()=>{
      line(c,sun,1.7,0,-17,0,19);
      oval(c,0,0,10,12,col,sun,1.3);oval(c,0,0,5,11,'#ffe9aa',col,1.3);
      for(const h of [-11,11])line(c,'#50223c',4,-6,h,6,h);
      line(c,col,4,0,15,0,23)
    })
  }
  function petal(c,x,y,s,a,col){
    put(c,x,y,a,s,()=>{
      glyph(c,'M0 0Q-19 -16 0 -37Q19 -16 0 0Z',col+'b8','#fffbe7',1.4);
      glyph(c,'M0 -3L-3 -18L0 -31L3 -18Z','#fffbdca6')
    })
  }
  function fork(c,x,y,X,Y,u,col){
    const pts=[x,y];
    for(let i=1;i<7;i++)pts.push(x+(X-x)*i/7+sin(i*9+u*9)*7,y+(Y-y)*i/7+cos(i*7+u*13)*4);
    pts.push(X,Y);line(c,col+'55',8,...pts);line(c,col,3.8,...pts);line(c,'#fffdee',1.3,...pts);
    star(c,X,Y,7,sun,u*4)
  }
  function pieces(c,x,y,u,n,r,col,form){
    for(let i=0;i<n;i++){
      const a=i*2.4,v=clamp(u*1.18-i%4*.046),p=(.4+.6*(i%5)/4)*r*v;
      const z=sin(v*PI)*(13+i%4*8);
      put(c,x+p*cos(a),y+p*.46*sin(a)-z,v*5+i,1-v*.6,()=>{
        if(form===3){
          glyph(c,'M-4 -8H4V9L0 6L-4 8Z','#ffeabb','#863744');
          line(c,'#ba2843',1.6,-2,-5,2,-4,-2,1,1,4)
        }else if(form===2)glyph(c,'M0 -9L4 0L0 7L-4 0Z',col,'#e3ffff');
        else if(form===1)glyph(c,'M-7 3Q1 2 4 -9L6 3L2 6Z','#ffe5aa',col);
        else glyph(c,'M-7 -3L5 -5L7 3L-2 5Z',col,sun);
      })
    }
  }
  function special(c,f,u,r){
    const name=designs[f.race]?.[f.unit];
    if(!name)return;
    const lift=pulse(u)**.56, rise=1-(1-clamp(u*2.7))**3,fall=clamp((u-.27)*2.5);
    const col=tint[f.race],a=u*T;
    const orbit=(n,rad,angle,fn)=>{
      for(let i=0;i<n;i++){
        const b=i*T/n+angle;
        fn(cos(b)*rad,sin(b)*rad*.43,i,b)
      }
    };
    c.save();
    c.globalAlpha*=Math.min(1,lift*1.18);
    c.lineCap=c.lineJoin='round';
    const air=f.targetAir?-34:0;
    c.translate(0,air);
    switch(name){
      case 'gates':case 'walls':case 'palisade':{
        const gate=name==='gates',wall=name==='walls';
        orbit(8,r*.89,.4+u*.35,(x,y,i,b)=>{
          const h=rise*(gate ? 1 : wall ? .75 : 1.3);
          put(c,x,y,-cos(b)*.12,Math.min(1.15,r/85)*h,()=>{
            if(gate){
              glyph(c,'M0 0L-12 -9L-15 -32L0 -40L15 -32L12 -9Z','#17456dd1','#ffcc59',2.4);
              glyph(c,'M0 -5L-8 -18L0 -32L8 -18Z','#f4aa3c',sun,1.3);
              line(c,sun,1.8,-11,-29,0,-36,11,-29);
              for(let j=0;j<3;j++){
                const v=-45-j*4;
                if(i&(1<<j)){line(c,sun,2,-9,v,-2,v);line(c,sun,2,2,v,9,v)}
                else line(c,sun,2,-9,v,9,v)
              }
            }else if(wall){
              glyph(c,'M-14 0V-28H-8V-22H-3V-28H3V-22H8V-28H14V0Z','#9d5534cb',sun,2);
              line(c,sun,1,-14,-12,14,-12)
            }else blade(c,0,0,.72,.06*sin(i+a),sun)
          })
        });
        break
      }
      case 'hammer':case 'meteor':case 'fleet':case 'salvo':case 'lance':case 'wind':{
        if(name==='hammer'){
          const y=-86*(1-rise*rise)-8;
          put(c,0,y,.04*sin(a),1.1,()=>{
            glyph(c,'M-10 -62H10V-37L22 -30V-5L15 0H-15L-22 -5V-30L-10 -37Z','#a75527ec',sun,2);
            line(c,'#ffbf4d',5,-23,-7,23,-7);
            glyph(c,'M-16 -25H-7L0 -35L7 -25H16L0 -10Z',sun);
          });
          if(u>.3){earth(c,0,0,(u-.3)/.7,'#ffbe49',true,1.3);pieces(c,0,0,(u-.3)/.7,12,r,'#ffbe49',0)}
        }else if(name==='meteor'||name==='fleet'){
          orbit(name==='fleet'?3:6,r*.62,.3,(x,y,i)=>{
            const v=clamp((u-.06*i)*2.1);
            if(v<=0)return;
            const h=(1-v*v)*90;
            if(v<1)flame(c,x+h*.44,y-h,1.06,.45,lava);
            else star(c,x,y,11,sun,a)
          })
        }else if(name==='wind'){
          for(let j=0;j<3;j++)fork(c,(j-1)*41,-90,0,-9,u+j,j===0?jade:'#ffbe49');
        }else{
          const n=name==='salvo'?7:1;
          for(let i=0;i<n;i++){
            const d=(i-(n-1)/2)*.27-.68;
            blade(c,34*(1-rise),-12-57*(1-rise),n===1?1.48:.88,d,sun)
          }
        }
        break
      }
      case 'dragon':{
        // A gilded dragon head leans down and breathes a fan of fire.
        put(c,-11,-68+13*rise,.22,1.03,()=>{
          for(const sign of [-1,1]){
            c.save();c.scale(sign,1);
            glyph(c,'M7 -6L14 -31L17 -22L34 -36L22 -12L37 -14L19 4Z','#bc5c2c',sun,2);
            c.restore()
          }
          glyph(c,'M-21 -13L0 -21L21 -13L17 5L8 16H-8L-17 5Z','#1e4957','#ffbe49',2);
          glyph(c,'M-16 -9L-3 -4L-6 0ZM16 -9L3 -4L6 0Z',sun);
          glyph(c,'M-10 5L-5 19L-1 5ZM10 5L5 19L1 5Z',sun);
        });
        for(let i=-2;i<=2;i++)flame(c,i*10,-2-34*(1-rise),1.1+.34*sin(a+i),-.27*i+.14,lava);
        glow(c,0,-7,36,'#ff6b2599');break
      }
      case 'dipper':case 'nova':{
        const points=[[-58,-54],[-39,-68],[-21,-66],[-3,-82],[24,-80],[31,-60],[8,-55]];
        const s=name==='nova' ? .75 : 1.13;
        put(c,0,0,.12*cos(a),s,()=>{
          line(c,sun,1.8,...points.flat());
          points.forEach(([x,y],i)=>star(c,x,y,6+2*sin(a+i),sun,a*.25))
        });
        if(name==='nova'){
          orbit(8,r*.95,u,(x,y)=>fork(c,x,-76+y*.36,x*.37,y*.45,u,'#8784ff'));
          star(c,0,-28,lift*35,sun,u*.5)
        }break
      }
      case 'hydra':{
        // Nine green necks arc in from the rim; rain lands between them.
        orbit(9,r*.91,.21,(x,y,i,b)=>{
          const h=rise*(31+10*(i%3)+6*sin(a+i));
          const X=x*.79+sin(a+i)*4,Y=y-h;
          const pts=[x,y,x*1.08,y-h*.44,X,Y];
          line(c,'#aaff74',6,...pts);line(c,'#155b41',3.6,...pts);
          put(c,X,Y,-cos(b)*.44,.82,()=>{
            glyph(c,'M-9 -9L0 -6L9 -9L7 2L0 9L-7 2Z','#399146','#dcff74',1.7);
            line(c,sun,2,-5,-2,-2,0);line(c,sun,2,5,-2,2,0);
            line(c,rose,1.5,0,8,0,13)
          })
        });
        for(let i=0;i<22;i++){
          const v=(u*1.8+i*.381)%1,x=sin(i*21)*r*.87,y=cos(i*7)*r*.29-87+v*87;
          line(c,'#c1ff78ad',1.9,x+3,y-14,x,y);
          oval(c,x,y,1.9,3,'#e4ff81')
        }
        break
      }
      case 'eclipse':case 'pack':case 'phoenix':case 'eruption':case 'tails':{
        const black=name==='eclipse',n=name==='tails'?9:black?12:name==='pack'?5:8;
        if(black){
          const h=-103*rise;
          glow(c,0,h,46,'#ff5022c9');oval(c,0,h,22,22,'#311027','#ff982d',3);
          oval(c,0,h,19,19,null,sun,1.6);star(c,20*cos(a),h+20*sin(a),9,sun)
        }
        orbit(n,r*.84,u*.64,(x,y,i,b)=>{
          if(name==='tails')petal(c,x*.67,y*.67,1.3,-cos(b)*.91,'#ff76bb');
          else flame(c,x,y,(.65+.5*lift)*(.9+.25*sin(a+i)),-.34*cos(b),black?rose:lava)
        });
        if(name==='eruption')pieces(c,0,0,u,16,r,lava,0);
        break
      }
      case 'jaws':case 'hunt':case 'hunger':case 'spines':case 'rift':case 'sand':case 'thunder':{
        if(name==='thunder'||name==='rift'){
          earth(c,0,0,u,lava,true,1.5);
          if(name==='thunder')orbit(5,r*.7,.3,(x,y)=>fork(c,x*1.4,y-87,x,y,u,lava))
        }else if(name==='sand')pieces(c,0,-13,u,23,r,'#ffbe49',0);
        else{
          const bite=name!=='spines',teeth=name==='hunger'?14:name==='hunt'?6:10;
          orbit(teeth,bite?38+22*(1-fall):r*(1.8-rise),.06,(x,y,i,b)=>{
            put(c,x,y*1.55-19,b+PI/2,bite ? .88 : .72,()=>glyph(c,'M-7 0L0 22L7 0L0 -5Z',sun,bite?rose:lava,1.7))
          })
          if(name==='hunt')for(let j=-1;j<=1;j++)line(c,rose,2,-15+j*8,-36,12+j*8,-7);
          if(name==='hunger')glow(c,0,-18,26,'#a04ddbdd');
        }break
      }
      case 'sword':case 'rainbow':case 'blossom':{
        const many=name==='sword';
        if(many){
          oval(c,0,-77,51*rise,12*rise,'#64fbff1a',jade,2);
          orbit(9,47*(1-fall),u,(x,y)=>{
            if(fall<.95)blade(c,x,-48+42*fall+y*.62,.61,x*.008,jade)
          });
          blade(c,0,-6-36*(1-fall),1.61,-.09*(1-fall),jade);
          star(c,0,-9,22*fall,sun)
        }else{
          if(name==='blossom')orbit(7,r*.68,u,(x,y,i,b)=>petal(c,x,y,.7,b,'#ffb1d8'));
          for(let j=-1;j<=1;j++)blade(c,8*j,-4-(1-rise)*45,1.22,.58+j*.21,[violet,jade,sun][j+1])
        }
        break
      }
      case 'lotus':case 'petals':case 'spring':case 'butterfly':{
        const full=name==='lotus',butterfly=name==='butterfly';
        orbit(full?12:8,r*.76,.23+u*.28,(x,y,i,b)=>{
          if(butterfly){
            put(c,x,y-53*rise,.3*cos(b),.68,()=>{
              c.scale(.45+.55*Math.abs(cos(a*2+i)),1);
              glyph(c,'M0 0Q-25 -22 -14 -2Q-10 2 -12 10L0 3Q12 18 12 1Q24 -20 0 0Z',i%2?jade:violet,sun)
            })
          }else petal(c,x,y,(full?1.44:.92)*lift,cos(b)*(.27+u),name==='spring'?'#83fcaf':i%2?'#ff9acb':sun)
        });
        if(full){
          const h=rise*r*.85;
          c.beginPath();c.ellipse(0,-3,r*.94,h,0,PI,T);
          c.ellipse(0,-3,r*.94,r*.34,0,0,PI);
          c.fillStyle='#ffce5a22';c.fill();c.strokeStyle=sun;c.lineWidth=2;c.stroke();
          star(c,0,-h,10,sun)
        }break
      }
      case 'bolts':case 'moon':case 'mirror':case 'tide':case 'mountains':{
        if(name==='bolts')orbit(6,r*.87,u,(x,y)=>fork(c,0,-74,x,y,u,jade));
        if(name==='moon'||name==='mirror'){
          put(c,0,-60*rise,u*1.6,1,()=>{
            glow(c,0,0,48,'#8bfff6a9');
            if(name==='moon')glyph(c,'M0 -30A30 30 0 1 0 23 18Q-23 20 0 -30',sun,'#ffffff',2);
            else {
              oval(c,0,0,36,36,'#65efe52a',jade,2);
              for(let i=0;i<6;i++)star(c,36*cos(i*T/6),36*sin(i*T/6),5,sun)
            }
          });
          orbit(7,r*.77,u,(x,y)=>star(c,x,y-12*rise,6,sun,u))
        }
        if(name==='mountains')orbit(6,r*.78,.1,(x,y,i)=>put(c,x,y,0,rise,()=>{
          glyph(c,'M-22 0L-11 -18L-8 -15L3 -42L19 0Z','#348b95bb',jade,1.2);
          glyph(c,'M-5 -21L3 -42L11 -20L3 -26L0 -19Z',sun)
        }));
        if(name==='tide'){
          for(let j=0;j<3;j++)put(c,(j-1)*31,-17-j*9,.21*j,1.22*lift,()=>{
            glyph(c,'M-32 18Q-23 16 -18 -9Q-15 -36 17 -20Q-9 -16 5 -4L-1 -4L19 14Z','#519bffba',jade,2);
            glyph(c,'M-18 -9Q-15 -36 17 -20L8 -19L15 -12L0 -16L-3 -11L-8 -14Z',sun)
          })
        }break
      }
      case 'book':{
        put(c,0,-62*rise,-.15,1,()=>{
          c.scale(.12+.88*rise,1);
          glyph(c,'M-38 -22Q0 -16 38 -22V21Q0 27 -38 21Z','#ffebb9','#602433',2);
          for(const side of [-1,1]){
            line(c,'#572139',9,side*38,-26,side*38,26);
            line(c,'#ffac5b',3,side*38,-23,side*38,23)
          }
          for(let i=-4;i<=4;i++)for(let j=-2;j<=2;j++){
            const x=i*7,y=j*6;
            line(c,'#893540',1.25,x-2,y,x+2,y-1,x+1,y+2)
          }
          line(c,'#cb1436',3,-29,-8,-29+58*fall,-8+16*fall);
          if(fall>.38)put(c,13,7,-.14,1+.5*(1-fall),()=>{
            glyph(c,'M-12 -12H12V12H-12Z','#b4112d',rose,2);
            line(c,sun,3,-8,-2,-2,6,8,-7)
          })
        });
        pieces(c,0,-9,u,7,r,rose,3);break
      }
      case 'mask':case 'eyes':case 'night':{
        if(name==='mask'){
          for(const i of [-1,1])put(c,i*fall*12,-47+fall*21,i*fall*.37,1,()=>{
            c.scale(i,1);
            glyph(c,'M0 -34L24 -27L27 -6L17 21L0 33L3 14L0 4L6 -6L0 -12Z',i>0?'#f3d7ab':'#fff8d6',rose,2);
            glyph(c,'M6 -10L20 -15L16 -4L8 -3Z','#3b1738')
          });
          if(fall>0)pieces(c,0,-31,fall,10,r,rose,3)
        }else{
          orbit(name==='eyes'?7:3,r*.79,u*2,(x,y,i,b)=>{
            if(name==='night')lamp(c,x,y-44*lift,.82,.25*sin(b),rose);
            else put(c,x,y-43*lift,.24*sin(b),1,()=>{
              glyph(c,'M-15 0Q0 -16 15 0Q0 16 -15 0Z',sun,rose,2);
              oval(c,0,0,5,8,'#3b1738');glow(c,0,0,8,rose)
            })
          })
        }break
      }
      case 'chains':case 'strings':case 'thread':{
        orbit(name==='thread'?4:7,r*.9,.2,(x,y,i,b)=>{
          if(name==='chains'){
            for(let j=0;j<9;j++)put(c,x*j/8,y*j/8-26*sin(j*PI/8)*lift,b,1,()=>oval(c,0,0,6,j%2?3:1,null,j%2?sun:violet,2))
          }else{
            line(c,rose,1.65,x,y,x*.64,-68-14*sin(b+u),x*.24,-89);
            star(c,x,y,5,rose)
          }
        });break
      }
      case 'lamps':case 'procession':case 'paper':case 'ferry':{
        if(name==='paper'){pieces(c,0,0,u,16,r,rose,3);break}
        const ferry=name==='ferry';
        orbit(name==='procession'?10:6,r*.84,u*.81,(x,y,i,b)=>{
          lamp(c,x,y-rise*(20+12*sin(a+i)),.75,.25*sin(b+a),ferry?jade:rose);
          if(ferry)oval(c,x,y,13,4,null,jade,1)
        });
        break
      }
    }
    c.restore()
  }

  // A short, low-contrast second motion keeps Q readable under the larger E.
  function technique(c,f,u,r,col){
    if(f.kind==='storm'||f.kind==='shatter')earth(c,0,0,u,col,true,Math.min(r/58,1.6));
    if(f.kind==='blast')pieces(c,0,0,u,8,r,col,f.race);
    if(f.kind==='execute'){
      line(c,rose,3,-24,-44,16,-4);line(c,sun,2,24,-44,-16,-4)
    }
    const n=f.kind==='guard'?2:6;
    for(let i=0;i<n;i++){
      const a=i*T/n+u*.64,b=pulse(u),x=cos(a)*r*.8,y=sin(a)*r*.38;
      const h=34*b;
      switch(f.kind){
        case 'snare':line(c,col,2,x,y,x*.9,y-h*.55,x*.72,y-h);break;
        case 'drain':flame(c,x*(1-u),y*(1-u)-19,.48,a,col);break;
        case 'heal':case 'mend':
          line(c,sun,2,x-4,y-h,x+4,y-h);line(c,col,2.5,x,y-h-5,x,y-h+5);break;
        case 'guard':case 'aegis':
          put(c,x,y-h*.5,0,.91,()=>glyph(c,'M-8 -9L0 -13L8 -9V3L0 10L-8 3Z',col+'75',sun,1.4));break;
        case 'fury':flame(c,x,y,.78,0,col);break;
        case 'shot':case 'chain':star(c,x,y-h*.5,5,sun,u);break
      }
    }
  }
  function defeat(c,f,u){
    const b=globalThis.DATA?.races[f.race]?.defs[f.unit]?.building;
    const elite=f.unit==='avatar'||f.unit==='titan'||f.unit==='sage';
    const size=b?1.75:elite?1.15:.76,col=tint[f.race]||sun;
    c.save();c.globalAlpha*=1-u*u;
    if(f.air)c.translate(0,-51*(1-u*u));
    c.scale(size,size);
    oval(c,0,0,43*u,16*u,col+'29',col,1.6);
    glow(c,0,-14,32*(1-u),col+'a5');
    pieces(c,0,-9,u,b?16:elite?12:7,56,col,f.race);
    if(f.race===2||f.race===3)for(let i=-1;i<2;i++){
      const x=14*i+sin(u*6+i)*7,y=-8-u*(57-i*11);
      if(f.race===2)star(c,x,y,8*(1-u),jade,u);
      else flame(c,x,y,.55*(1-u),.2*sin(i+u),jade)
    }
    c.restore()
  }
  function aura(c,f,u,layer,compact){
    const col=({heal:'#80ffad',mend:'#ffd96c',snare:'#94c4ff',drain:'#db6cff',guard:'#8af3ff',aegis:'#f4cd76',fury:'#ff7042'})[f.kind]||tint[f.race];
    const hero=f.type==='advanced',r=Math.min(5,f.radius||1)*43*(.5+.5*sin(u*PI/2));
    if(f.shattered){
      const travel=1-(1-u)*(1-u);
      c.globalAlpha=1-u*u;
      oval(c,0,0,r*travel,r*.5*travel,'#e8355117','#ff5f76',2);
      for(let i=0;i<15;i++){
        const a=i*T/15,dist=r*(.7+(i%3)*.15)*travel;
        c.save();
        c.translate(cos(a)*dist,sin(a)*dist*.5-sin(PI*u)*(26+8*(i%4)));
        c.rotate(a+u*(3+i%5));
        glyph(c,'M-9 0L4 -4L9 -1L3 3Z',i%4?'#ffe5bf':'#ff5b6f','#672c46',1.2);
        c.restore()
      }
      return
    }
    c.globalAlpha*=Math.min(1,pulse(u)*2);
    if(layer!=='front')circle(c,f,u,col,hero,r,compact);
    if(layer==='ground')return;
    if(compact){
      c.globalAlpha*=hero ? .62 : .46;
      const s=hero ? .78 : .73;
      c.scale(s,s);
    }
    if(hero)special(c,f,u,Math.max(40,Math.min(r,compact?92:128)));
    else technique(c,f,u,r,col)
  }
  function circle(c,f,u,col,hero,r,compact){
    c.save();c.globalAlpha*=compact ? .46 : hero ? .72 : .8;
    c.save();c.scale(1,.51);c.rotate(.28*u);
    oval(c,0,0,r,r,col+'19',col,hero?3.5:1.7);
    if(hero)oval(c,0,0,r*.9,r*.9,null,'#ffeaad',1.2);
    const n=compact&&!hero ? 0 : [8,12,9,6][f.race]||8;
    for(let i=0;i<n;i++){
      c.rotate(T/n);c.save();c.translate(r,0);c.scale(hero?1:.7,hero?1:.7);
      if(f.race===0)glyph(c,'M-13 0L0 -6L13 0L0 6Z',col,'#fffde3');
      if(f.race===1)glyph(c,'M-12 -5L18 0L-9 4L1 0Z',col);
      if(f.race===2)glyph(c,'M-18 0Q-4 -15 9 0Q-4 15 -18 0Z',col+'b5','#e9fff9');
      if(f.race===3){c.rotate(.26);c.fillStyle='#ffeabc';c.fillRect(-11,-5,23,10);line(c,'#c53437',2,-8,0,-3,-2,3,2,8,-1)}
      c.restore();
    }
    c.restore();
    if(!compact)for(let i=0;i<8;i++){
      const a=i*T/8,x=cos(a)*r,y=sin(a)*r*.51;
      const h=(hero?68:37)*(f.kind==='drain'?1-u:u);
      line(c,col+'82',2,x,y-h,x,y-h+13);glow(c,x,y-h,hero?8:5,col)
    }
    c.restore();
  }
  // Small rising signs distinguish the extra E effect from the larger spell
  // and the ground ring of the faction command. Paths are in an 18px medallion.
  const seals={
    breakTime:['#ffd991','M-6 -4L0 -6L-2 0L1 0L-2 5Q-6 2 -6 -4M2 -6L6 -4Q6 3 0 6L4 -2L1 -2Z'],
    ward:['#8afbeb','M-6 -4L0 -6L6 -4Q6 3 0 6Q-6 3 -6 -4M0 -4V3Q4 0 4 -3Z'],
    heal:['#97ffaf','M-2 -6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z'],
    fury:['#ff9e4e','M0 -7L1 -1L7 -3L3 0L5 5L0 2L-5 5L-3 0L-7 -3L-1 -1Z'],
    ready:['#ffe590','M-5 -5L0 0L-5 5ZM0 -5L6 0L0 5Z'],
    venom:['#acfa65','M0 -7Q10 5 0 6Q-10 5 0 -7M-3 2Q-3 4 0 4Z'],
    burn:['#ff9850','M-4 -4Q-4 0 -2 -1L0 -7Q1 -2 4 -1L5 -3Q8 4 0 6Q-7 5 -4 -4'],
    slowTime:['#93cdff','M-6 -5L0 -2L6 -5V-2L0 1L-6 -2ZM-6 0L0 3L6 0V3L0 6L-6 3Z'],
    surgeTime:['#91f7ce','M-6 5L0 2L6 5V2L0 -1L-6 2ZM-6 0L0 -3L6 0V-3L0 -6L-6 -3Z'],
    hexTime:['#ed93ff','M-5 -6H5V-4L1 0L5 4V6H-5V4L-1 0L-5 -4ZM-3 4H3L0 1Z'],
    silenceTime:['#e5b1ff','M-5 -3L-3 -5L5 3L3 5ZM3 -5L5 -3L-3 5L-5 3Z'],
    weakTime:['#ffb4aa','M-2 -6H2V0H6L0 6L-6 0H-2Z'],
    beaconTime:['#ffe688','M-1 -6H1V-2H-1ZM-1 6H1V2H-1ZM-6 -1H-2V1H-6ZM2 -1H6V1H2Z'],
    focus:['#9bdaff','M1 -7L-5 1H-1L-2 7L5 -2H1Z'],
    cleanse:['#98eefe','M0 -7L2 -2L7 0L2 2L0 7L-2 2L-7 0L-2 -2Z'],
    purify:['#fff4b6','M-6 -4Q0 -3 0 5Q-5 5 -6 -4M6 -4Q0 -3 0 5Q5 5 6 -4M0 -7L2 -4L0 -1L-2 -4Z']
  };
  function seal(c,action,u){
    if(u<.19||u>=1||!seals[action])return;
    const [col,mark]=seals[action],v=(u-.19)/.81,s=Math.min(1,9*v)+.15*sin(v*PI*2);
    c.save();c.translate(14,-9-v*20);c.scale(s,s);
    c.globalAlpha*=Math.min(1,(1-v)*4);
    oval(c,0,0,9,9,'#0a152a',col,1.5);
    glyph(c,mark,col);
    c.restore()
  }
  globalThis.CombatFX={seal,
    // Caller translates the context to the attacker. Deltas are projected pixels.
    draw(c,f,dx,dy,layer='all',compact=false){
      c.save();const u=Math.max(0,Math.min(1,f.age/f.duration));
      if(f.type==='advanced'||f.type==='skill')aura(c,f,u,layer,compact);
      else if(f.type==='death')defeat(c,f,u);
      else {
        strike(c,f,u,dx,dy);
        if(!f.secondary&&f.type==='strike'&&u>.55&&['titan','avatar','sage','tower','base'].includes(f.unit)){
          const v=(u-.55)/.45,col=tint[f.race],h=dy-(f.targetAir?52:22);
          c.globalAlpha*=1-v;
          star(c,dx,h,5+13*v,sun,v*.7);
          for(let i=0;i<6;i++){
            const a=T*i/6+.4,d=7+15*v;
            line(c,col,2,dx+d*cos(a),h+d*sin(a),dx+(d+6)*cos(a),h+(d+6)*sin(a))
          }
        }
      }
      c.restore()
    }
  }
})();

