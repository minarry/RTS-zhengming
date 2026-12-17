// The animated index uses the very same geometry and strike renderer as a live game.
// Timing is slowed down for readability. The straw target is only a visual aid.
(() => {
'use strict';
const all=['worker','melee','ranged','vanguard','heavy','mage','flyer','sage','warden','titan','seeker','avatar','base','house','barracks','temple','roost','tower','relic','forge','shrine','depot'];
const hues=['#ddb05a','#f57533','#77e0da','#db94ec'];
const themes=['#264341','#482727','#1c4152','#312241'];
function target(c,x,y,t,hit){
  c.save();c.translate(x,y);
  c.fillStyle='#060e124d';c.beginPath();c.ellipse(0,1,22,6,0,0,Math.PI*2);c.fill();
  c.rotate(hit*.16);
  c.fillStyle='#684430';c.fillRect(-4,-44,8,45);c.fillRect(-17,-36,34,4);
  c.strokeStyle='#cc956b';c.lineWidth=2;c.beginPath();c.moveTo(-10,0);c.lineTo(0,-14);c.lineTo(11,0);c.stroke();
  for(let i=0;i<5;i++){
    c.fillStyle=['#322a28','#d5b478','#aa372f','#ffe6ad','#ad372d'][i];
    c.beginPath();c.arc(0,-32,[17,15,12,7,3][i],0,Math.PI*2);c.fill()
  }
  if(hit>0){
    c.strokeStyle='#fff8c2';c.lineWidth=1.5;c.globalAlpha=hit;
    for(let i=0;i<8;i++){
      const a=i*2.4,r=16+19*(1-hit);
      c.beginPath();c.moveTo(Math.cos(a)*r,Math.sin(a)*r-33);c.lineTo(Math.cos(a)*(r+6),Math.sin(a)*(r+6)-33);c.stroke();
    }
  }
  c.restore()
}
function draw(c,r,type,clock,mode,team=0){
  const d=DATA.races[r].defs[type],hue=hues[r],b=d.building;
  const stage=b&&(mode==='build'||mode==='finish')?Art.architecture.preview(type,clock,mode):null;
  const t=clock%2.65,delta=t-1.08,cast=!b&&mode&&d[mode],isHero=mode==='advanced';
  const aimed=!!cast&&['chain','shot','shatter','blast','execute'].includes(cast.kind);
  const attack=d.attack, fight=!stage&&mode!=='run'&&d.damage>0&&(!cast||aimed);
  const ranged=d.range>2.3||aimed,span=b?188:ranged?186:94;
  const multi=cast?(cast.swoop?1:cast.kind==='chain'?2:0):({moon:1,lightning:2,rain:2,swords:3,spine:2,b_avatar:2,s_avatar:3})[attack]||0;
  const others=[[56,-48],[67,8],[5,-75]];
  const exit=cast?.finale&&Math.floor(clock/2.65)%2===0,retreat=exit?Math.max(0,Math.min(1,(delta-.14)/.83)):0;
  const change=cast?.sidereal&&Math.floor(clock/2.65)%2===0;
  const drift=change?Math.min(1,Math.max(0,(delta-.08)/.92)):0;
  const charging=cast?.ram&&Math.floor(clock/2.65)%2===0;
  const run=charging?Math.max(0,Math.min(1,(t-1.08)/.6)):0;
  const cut=cast?.lava&&Math.floor(clock/2.65)%2===0;
  const draft=cast?.draft?Math.max(0,Math.min(1,(t-1.25)/.85)):0;
  const escort=!!cast?.watchfire&&Math.floor(clock/2.65)%2===1;
  const flight=cast?.watchfire?Math.min(1,Math.max(0,(t-.83)/.83)):0;
  const x=cast?.lamp||cast?.dew?77:cast?.flood?65:cast?.miasma?74:cast?.rivet?56:cast?.craft?96:cast?.watchfire?155+flight*(escort?-51:53):cast?.reap?85:cast?.zenith||cast?.cinders?82:cast?.recoil?79:cast?.school?132:cast?.wingcut?88:cast?.draft?141-draft*82:cast?.patch?107+Math.min(1,t/1.46)*57:cast?.paper?169:cast?.lotus?177:cast?.lava?(cut?88:197):cast?.ram?(charging?115+run*135:194):cast?.edict?72:cast?.blade?76:cast?.eclipse?89:cast?.sidereal?130+drift*126:cast?.finale?176-retreat*107:cast?.swoop?70:cast?.batter?102:cast?.breach?83:cast?.pursuit?91:cast?.eye?190:cast?.wake?105-38*Math.max(0,Math.min(1,(delta-.45)*1.4)):cast?.song?200:cast?.stomp?96:cast?.thunder?87:cast?.convoy?261-52*Math.min(1,Math.max(0,delta/.95))+Math.max(0,delta-1.15)*150:fight?200-span/2:200,y=b?168:cast?159:174,tx=x+span;
  const w=400,h=214;
  c.save();c.scale(c.canvas.width/w,c.canvas.height/h);
  const grad=c.createRadialGradient(x,100,8,x,100,230);grad.addColorStop(0,themes[r]);grad.addColorStop(1,'#06191f');
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  for(let i=0;i<3;i++){
    c.beginPath();c.moveTo(0,h);
    for(let j=0;j<420;j+=6){
      const peak=Math.sin(j*.04+i*2)*12+Math.cos(.12*j+i*10)*8+Math.sin(j*.23)*4;
      c.lineTo(j,70+i*25+peak+47*Math.sin(Math.PI*j/400))
    }
    c.lineTo(400,h);c.closePath();c.fillStyle=['#bfdabb0b','#03191c42','#03161c72'][i];c.fill()
  }
  for(let i=0;i<27;i++){
    c.fillStyle=hue+'80';
    const p=(i*573%400)+Math.cos(clock+i)*6,q=(230+i*67-clock*9%230)%230;
    c.fillRect(p,q,1.7,1.7)
  }
  c.strokeStyle=hue+'52';c.lineWidth=1;
  for(const radius of [75,84]){c.beginPath();c.ellipse(x,y,radius,radius*.23,0,0,Math.PI*2);c.stroke()}
  const sig=isHero&&cast?.signature,area=sig&&['pulse','hits','impact'].includes(sig.scope)&&!aimed;
  if(cast?.lamp||cast?.dew||cast?.flood||cast?.miasma||cast?.rivet||cast?.craft||cast?.watchfire||cast?.reap||cast?.zenith||cast?.cinders||cast?.recoil||cast?.school||cast?.wingcut||cast?.draft||cast?.paper||cast?.patch||cast?.lotus||cast?.lava||cast?.ram||cast?.edict||cast?.blade||cast?.eclipse||cast?.sidereal||cast?.finale||cast?.bulwark||cast?.swoop||cast?.batter||cast?.breach||cast?.eye||cast?.pursuit||cast?.song||cast?.wake||cast?.stomp||cast?.thunder||cast?.ember||cast?.skyway||cast?.convoy||cast?.toll){
    const unit=(kind,xx,yy,scale,moving,enemy=false)=>{
      const def=DATA.races[enemy?0:r].defs[kind];
      c.save();c.translate(xx,yy);c.scale(scale,scale);
      Art.draw(c,{id:7,race:enemy?0:r,type:kind,team:enemy?1-team:team,hp:def.hp,maxHp:def.hp,
        face:enemy?-1:1,order:{type:moving?'move':'hold'},building:!!def.building,
        progress:1,lastStrike:-10,moving,attackCd:0},clock,true);
      c.restore();
    };
    c.save();
    if(cast.lamp||cast.dew){
      const hero=!!cast.lamp,relay=hero&&Math.floor(clock/2.65)%2===0;
      const slide=Math.max(0,Math.min(1,(t-.45)/1.4)),done=slide>=1;
      const gx=relay?321-slide*154:171,green='#74f8dc',gold='#ffe196',red='#ff9678';
      const rip=(xx,yy,rr,tint)=>{
        c.beginPath();c.ellipse(xx,yy,rr,rr*.45,0,0,7);c.strokeStyle=tint;c.lineWidth=2;
        c.fillStyle=tint+'22';c.fill();c.stroke()
      };
      c.save();
      rip(101,154,106,green);
      if(relay){
        c.setLineDash([6,5]);c.beginPath();c.moveTo(105,149);c.lineTo(gx,144);c.strokeStyle=gold;c.stroke();
        c.setLineDash([]);rip(gx,145,24,gold);
      }
      if(!relay){
        unit('worker',134,109,.94,false);if(hero)unit('worker',171,146,1,false);
        if(t>.53&&hero){rip(134,100,29,green);rip(171,137,30,green)}
      }
      if(relay||!hero){
        unit('ranged',gx,145,1.2,relay&&slide>0&&!done);
        c.fillStyle='#0b2124';c.fillRect(gx-23,87,46,6);
        c.fillStyle=(relay?done:t>1.05)?green:red;c.fillRect(gx-22,88,(relay?done:t>1.05)?37:13,4);
      }
      unit('melee',relay?350-slide*80:301-slide*68,160,.96,true,true);
      c.font='bold 14px Microsoft YaHei';c.textAlign='right';c.fillStyle=gold;
      c.fillText(!hero?'含苞 · 先把伤兵撤回':relay?'归灯 · H 驻守再按 E':'莲华结界 · 直接 E 护矿',386,23);
      c.textAlign='center';c.fillStyle=green;c.font='bold 13px Microsoft YaHei';
      c.fillText(!hero?(t>1.05?'实疗同伴满 16 · 四级前 +80 经验':'含苞治疗周围友军'):
        !relay?'全队近身护体 · 持续 5 秒':done?'已接回 · 回复生命，Q 就绪':'让标记伤兵移入圈内',215,207);
      c.restore();
    }else if(cast.flood||cast.miasma){
      const hero=!!cast.flood,dodge=hero&&Math.floor(clock/2.65)%2;
      const jade='#7bf2dc',gold='#ffda8d',coral='#ff9f84',age=t-.48,land=age>=1.3;
      const ring=(x,y,r,tint)=>{
        c.fillStyle=tint+'1e';c.strokeStyle=tint;c.lineWidth=1.8;
        c.beginPath();c.ellipse(x,y,r,.52*r,0,0,2*Math.PI);c.fill();c.stroke();
      };
      const arrow=(x,y,sgn,color)=>{
        c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x,y+sgn*21);
        c.moveTo(x-6,y+sgn*14);c.lineTo(x,y+sgn*21);c.lineTo(x+6,y+sgn*14);c.stroke();
      };
      const slide=dodge?Math.min(1,Math.max(0,(age-.12)/1.06)):Math.min(1,Math.max(0,(age-1.3)/.28));
      const y1=134-37*slide,y2=154+35*slide,ink=dodge?coral:jade;
      if(hero&&age>=0){
        c.save();c.translate(x,144);c.scale(1,.5);c.beginPath();
        c.arc(0,0,47,Math.PI/2,Math.PI*1.5);c.arc(243,0,47,-Math.PI/2,Math.PI/2);c.closePath();
        c.fillStyle=ink+(land?'46':'1e');c.fill();c.strokeStyle=ink;c.lineWidth=2;c.stroke();
        c.setLineDash([5,4]);c.beginPath();c.moveTo(0,0);c.lineTo(243,0);c.stroke();
        c.restore();
        for(const k of [-1,1])arrow(238,144+k*5,k,land?gold:ink);
        ring(308,144,11,gold);
      }
      if(!hero){
        unit('seeker',154,166,.8,false);
        if(t>.4)ring(275,142,46,gold);
        if(t>1.1)ring(275,142,77,jade);
      }
      unit('ranged',hero?308:275,y1,.83,slide>0&&slide<1,true);
      unit('melee',hero?198:320,y2,.85,slide>0&&slide<1,true);
      c.textAlign='right';c.font='bold 14px Microsoft YaHei';c.fillStyle=gold;
      c.fillText(!hero?'鸣砂蝎先手 · 蛇瘴接应':dodge?'反制 · 横移出水道':'分潮 · 从侧翼切开',386,24);
      c.textAlign='center';c.fillStyle=ink;c.font='bold 13px Microsoft YaHei';
      c.fillText(!hero?(t>1.1?'命中减速部队 · 直接伤害 +40%':'等鸣砂蝎减速') :
        age<0?'右键点名中蛇毒或减速的地兵':land?(dodge?'离开水道 · 落空':'分向两侧 · 拆开阵形'):
          '落潮倒计时 '+(1.3-age).toFixed(1)+' 秒',224,207);
    }else if(cast.rivet||cast.craft){
      const hero=!!cast.rivet,green='#87ffe2',gold='#ffe3a5',red='#ffab8b';
      const dodge=hero&&Math.floor(clock/2.65)%2,shot=t>=1,land=t>=1.9;
      const line=(x,y,a,b,color,width=2)=>{
        c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
      };
      const ring=(x,y,rad,color)=>{
        c.beginPath();c.ellipse(x,y,rad,rad*.48,0,0,Math.PI*2);
        c.fillStyle=color+'14';c.fill();c.strokeStyle=color;c.lineWidth=1.6;c.stroke();
      };
      const bx=hero?144:237;
      if(hero)ring(bx,145,87,green);
      unit('depot',bx,143,.61,false);
      const repaired=t>.46;
      c.fillStyle='#041b20';c.fillRect(bx-34,59,68,6);
      c.fillStyle=repaired?green:red;c.fillRect(bx-34,59,repaired?(hero?58:43):30,6);
      if(repaired&&t<1.28){
        c.textAlign='center';c.fillStyle=green;c.font='bold 15px Microsoft YaHei';
        c.fillText(hero?'+160':'+55',bx,52);
        line(x+10,126,bx-18,114,green);
      }
      if(hero){
        const ex=312+(dodge?Math.min(55,Math.max(0,(t-1.05)*75)):0);
        unit('ranged',207,158,.86,false);
        if(shot&&!land){
          line(215,127,312,134,gold,1.2);ring(312,158,37,red);
          const k=(t-1)/.9;
          line(bx+168*k,82+43*k,bx+168*k+12,86+43*k,gold,3.4);
        }
        unit('melee',ex,158,.89,dodge&&shot&&!land,true);
        if(land){
          ring(312,158,36,dodge?red:gold);
          if(!dodge)for(const dx of [-14,0,14])line(312+dx,163,318+dx,137,gold,2.4);
        }
      }else{
        unit('ranged',342,156,.87,false,true);
        if(!repaired)line(336,125,bx+25,120,red);
        if(t>1.32){ring(bx,146,58,green);line(bx+45,88,bx+45,109,green,3);line(bx+35,98,bx+55,98,green,3)}
      }
      c.font='bold 16px Microsoft YaHei';c.textAlign='right';c.fillStyle=gold;
      c.fillText(!hero?'补阙 · 抢修完工建筑':dodge?'反制 · 离开落点':'架弩 · 普通地兵接应',387,23);
      c.font='13px Microsoft YaHei';
      c.fillText(hero?'大匠留在楼边 6 格内':'3 格内各修 55 耐久',387,43);
      c.textAlign='center';c.fillStyle=green;
      c.fillText(!hero?(repaired?'单次实修满 40 · 四级前 +120 经验':'驿仓受损 · 墨工靠近'):
        !shot?'右键抢修后按 E · 0.8 秒就绪':!land?'连弩主击引射 · 0.9 秒后落弩':
        dodge?'移出弩圈 · 落空':'命中地兵 · 定身 1.4 秒',200,205);
    }else if(cast.watchfire||cast.reap){
      const hero=!!cast.watchfire,killed=t>=.62,late=t>=1.88;
      const jade='#87ffe6',gold='#ffe09c',red='#ffad99';
      const strike=(ax,ay,bx,by,ink)=>{
        c.strokeStyle=ink;c.lineWidth=2.7;c.beginPath();c.moveTo(ax,ay);
        c.quadraticCurveTo((ax+bx)/2,ay-31,bx,by);c.stroke();
        c.fillStyle=ink;c.beginPath();c.arc(bx,by,4,0,Math.PI*2);c.fill();
      };
      const bar=(x,y,r)=>{
        c.fillStyle='#0e111a';c.fillRect(x-20,y,40,5);
        c.fillStyle=r<.4?red:jade;c.fillRect(x-20,y,40*r,5);
      };
      if(!killed){unit('melee',253,164,.8,false,true);bar(253,105,.24)}
      if(hero){unit('ranged',47,167,.87,false);bar(47,101,.43)}
      if(!late||!hero||escort){unit('ranged',345,141,.86,false,true);bar(345,82,hero?.28:.67)}
      if(!killed&&t>.24)strike(x+19,103,253,138,jade);
      if(hero&&killed&&flight<1)strike(x+20,97,x+39,86,gold);
      if(escort&&flight>=1){
        c.fillStyle=jade+'25';c.strokeStyle=jade;c.lineWidth=2;
        c.beginPath();c.ellipse(47,144,36,44,0,0,Math.PI*2);c.fill();c.stroke();
        if(late)strike(334,117,80,137,red);
      }else if(hero&&late&&t<2.28)strike(x+17,105,345,126,jade);
      c.textAlign='right';c.fillStyle=gold;c.font='bold 16px Microsoft YaHei';
      c.fillText(!hero?'拘魄 · 先看血量比例':escort?'M 回身 · 把灯交给伤兵':'Q 追击 · 消耗回灯',387,23);
      c.font='13px Microsoft YaHei';
      c.fillText(!hero?'不足四成伤害翻倍 · 工人不刷新':escort?'移近至 4 格 · 别飞离 6 格':'巡更 5 秒内亲手击杀战兵得灯',387,43);
      c.textAlign='center';c.fillStyle=jade;
      c.fillText(!killed?(hero?'先按 E':'自动锁定低血比'):!hero?'击杀战兵 · 剩余冷却至多 1.25 秒':
        !late?'得灯 · 4 秒内决定':escort?'护送 · 挡两次远处普攻主击':'追击 · 本轮不能交灯',200,205);
    }else if(cast.zenith||cast.cinders){
      const hero=!!cast.zenith,help=hero&&Math.floor(clock/2.65)%2;
      const jade='#8ff4db',gold='#ffda8f',red='#ff967b',elapsed=t-.35;
      const slide=Math.max(0,Math.min(1,(elapsed-.2)/1.15)),guard=hero?350-(help?76*slide:0):302;
      const inside=guard<296,done=elapsed>=1.6,ink=inside?jade:done?red:gold;
      const ray=(ax,ay,bx,by,ink)=>{
        c.strokeStyle=ink;c.lineWidth=3;c.beginPath();c.moveTo(ax,ay);
        c.lineTo((ax+bx)/2,(ay+by)/2-11);c.lineTo((ax+bx)/2-3,(ay+by)/2+6);c.lineTo(bx,by);c.stroke();
      };
      if(hero&&elapsed>=0){
        c.fillStyle=ink+'22';c.strokeStyle=ink;c.lineWidth=2;
        c.beginPath();c.ellipse(230,156,69,29,0,0,Math.PI*2);c.fill();c.stroke();
        if(inside)ray(230,156,guard,177,jade);
        if(done&&!inside){ray(210,100,250,133,red);ray(250,100,210,133,red)}
      }
      unit('ranged',230,153,.84,false,true);
      unit('melee',guard,177,.8,help&&slide>0&&slide<1,true);
      if(!hero)unit('heavy',304,117,.77,false,true);
      if(elapsed>=0&&elapsed<.46)ray(x+25,108,230,123,gold);
      if(!hero&&elapsed>.3&&elapsed<1.35){ray(230,123,guard,153,gold);ray(230,123,304,92,gold)}
      c.textAlign='right';c.fillStyle=gold;c.font='bold 16px Microsoft YaHei';
      c.fillText(!hero?'星火 · 优先弹射战兵':help?'反制 · 派普通战兵接应':'孤星 · 点名侧翼',387,24);
      c.font='13px Microsoft YaHei';
      c.fillText(!hero?'主击后 · 两道半伤副击':help?'靠拢可解围 · 小心弹射':'维持视野 · 别拉开超过 9 格',387,44);
      c.textAlign='center';c.fillStyle=ink;
      if(hero&&elapsed>=0)c.fillText(done?(inside?'接应成功':'禁法封攻 2.2 秒'):'孤星 '+(1.6-elapsed).toFixed(1)+' 秒',230,207);
    }else if(cast.recoil||cast.school){
      const hero=!!cast.recoil,evade=hero&&Math.floor(clock/2.65)%2;
      const worker=hero?155:x,mark=t>=.66,fire=hero&&!evade&&t>=1.53;
      const run=Math.max(0,Math.min(1,(t-.66)/.79)),aim=270,enemy=aim+(evade?84*run:0);
      const gold='#ffe198',red='#ffa677',jade='#86f6dd';
      const ring=(x,y,r,ink)=>{
        c.fillStyle=ink+'24';c.strokeStyle=ink;c.lineWidth=1.8;
        c.beginPath();c.ellipse(x,y,r,r*.4,0,0,Math.PI*2);c.fill();c.stroke();
      };
      if(mark){
        ring(aim,154,62,fire?red:gold);
        if(fire){
          c.strokeStyle=red;c.lineWidth=3;c.beginPath();c.moveTo(worker,158);
          for(let i=1;i<=8;i++)c.lineTo(worker+(aim-worker)*i/8,i%2?148:158);
          c.stroke();
          for(let i=-1;i<=1;i++){c.beginPath();c.moveTo(aim+15*i,157);c.lineTo(aim+15*i+8,137);c.stroke()}
        }
      }else{
        c.strokeStyle=red;c.lineWidth=2;c.beginPath();c.moveTo(aim,131);c.lineTo(aim+(worker-aim)*t/.66,142);c.stroke();
      }
      if(hero)unit('worker',worker,166,.85,false);
      unit('ranged',enemy,147,.81,!!evade&&run>0&&run<1,true);
      if(!fire)ring(worker,160,38,jade);
      c.textAlign='right';c.fillStyle=gold;c.font='bold 16px Microsoft YaHei';
      c.fillText(!hero?'卷鳞 · 扛住主击':evade?'反制 · 走出地印':'返震 · 提前收鳞',387,23);
      c.font='13px Microsoft YaHei';
      c.fillText(!hero?'首次留印 +70 经验':evade?'印留原地 · 不跟射手走':'0.7 秒后可震 · 只打地兵',387,43);
      c.textAlign='center';c.fillStyle=fire?red:jade;
      c.fillText(fire?'卷鳞结束':'减伤 65%',worker,95);
      if(mark)c.fillText(fire?'减速 · 易受物伤':'地印',aim,202);
    }else if(cast.wingcut||cast.draft){
      const flight=!!cast.draft,split=!flight&&Math.floor(clock/2.65)%2===1;
      const on=t>=.56,fired=t>=2.36,k=Math.min(1,Math.max(0,(t-.78)/1.47));
      const mx=flight?261:split?235+81*k:235+10*k,my=split?132-30*k:132;
      const ring=(xx,yy,r,ink)=>{
        c.fillStyle=ink+'18';c.strokeStyle=ink;c.lineWidth=1.7;
        c.beginPath();c.ellipse(xx,yy,r,r*.44,0,0,2*Math.PI);c.fill();c.stroke();
      };
      const gold='#ffdc83',hot='#ff965e',ice='#8bfbd9';
      if(on&&!flight){
        ring(mx,my,80,hot);
        c.lineWidth=3;c.beginPath();c.ellipse(mx,my,80,35,0,-Math.PI/2,Math.PI*2*Math.max(0,(2.36-t)/1.8)-Math.PI/2);c.stroke();
      }
      if(flight&&t>1&&t<1.72)ring(mx,144,62,hot);
      unit('ranged',294,154,.68,false,true);unit('melee',222,161,.7,false,true);
      if(!flight){
        unit('heavy',mx,my,.65,k>0&&k<1,true);
        if(on){
          c.fillStyle=gold;c.beginPath();c.moveTo(mx,my-70);c.lineTo(mx+6,my-60);c.lineTo(mx,my-53);c.lineTo(mx-6,my-60);c.fill();
        }
        if(!split&&fired){ring(222,161,20,ice);ring(294,154,20,ice)}
      }
      if(flight?draft===0&&t>.65:!on){
        const a=flight?(t-.65)/.6:t/.56;
        c.fillStyle=hot;c.beginPath();c.arc(x+40+(mx-x-40)*a,100+16*a-29*Math.sin(a*Math.PI),5,0,Math.PI*2);c.fill();
      }
      c.textAlign='right';c.font='bold 16px Microsoft YaHei';c.fillStyle=gold;
      c.fillText(flight?'借风 · 落火后脱离':split?'反制 · 带火者离队':'衔焰 · 拦住跟兵',388,22);
      c.font='13px Microsoft YaHei';
      if(!split)c.fillText(flight?'命中至少两名地兵':'点前排 · 随后转火',388,43);
      c.textAlign='center';c.fillStyle=ice;c.font='bold 14px Microsoft YaHei';
      c.fillText(flight?'按 M 移动提速 40% · 进攻不提速':fired?split?'同伴已出圈 · 无人被拦':'两人定身 1.6 秒 · 带火者仍可走':
        '火圈跟随目标 1.8 秒 · 只拦其他普通地兵',200,201);
    }else if(cast.paper||cast.patch){
      const patch=!!cast.patch,escape=!patch&&Math.floor(clock/2.65)%2===1;
      const arrived=t>=1.46,gold='#ffe093',jade='#88ffde';
      const courier=patch?x:32+Math.min(1,t/1.46)*78,enemy=279+(escape?Math.min(1,t/1.3)*96:0);
      c.strokeStyle=gold;c.fillStyle='#ffd07814';c.lineWidth=1.4;
      if(!patch){
        c.setLineDash([5,4]);c.beginPath();c.ellipse(196,141,128,43,0,0,Math.PI*2);c.stroke();c.fill();c.setLineDash([]);
        unit('melee',enemy,144,.88,escape&&!arrived,true);
        unit('worker',courier,175,.76,!arrived);
      }
      unit('depot',patch?239:186,119,.63,false);
      c.fillStyle=gold;c.textAlign='right';c.font='bold 16px Microsoft YaHei';
      c.fillText(patch?'纸遁 · 交货补栈':escape?'反制 · 撤出纸门':'买路 · 交货封普攻',388,22);
      c.font='13px Microsoft YaHei';c.fillText(patch?'护身时交货 · 仅一次':'守栈 4 格 · 拦敌 6.5 格',388,42);
      c.textAlign='center';c.font='bold 14px Microsoft YaHei';
      if(!arrived)c.fillText('14 金',courier,patch?79:120);
      else if(patch){c.fillStyle=jade;c.fillText('+24',237,59)}
      else if(!escape){
        c.strokeStyle='#ff937c';c.beginPath();c.moveTo(enemy-9,74);c.lineTo(enemy+9,92);c.moveTo(enemy+9,74);c.lineTo(enemy-9,92);c.stroke();
      }
      c.fillStyle=jade;c.fillText(patch?'普通小厮 · 护身 3 秒，受损栈回复 24':
        !arrived?'开门 1 秒后 · 等运货工人靠近':escape?'无人可封 · 14 金全部入库':'付 7 金 · 7 金入库 · 封普攻 2.5 秒',200,202);
    }else if(cast.lotus){
      const give=Math.floor(clock/2.65)%2===0,on=t>=.35,spent=give&&t>1.54;
      const gold='#ffdf85',jade='#86ffd8',ink=spent?jade:gold;
      const meter=Math.max(0,Math.min(1,(t-.5)/.9));
      const ring=(u,v,size)=>{
        c.fillStyle=ink+'1a';c.strokeStyle=ink;c.lineWidth=1.7;
        c.beginPath();c.ellipse(u,v,size,size*.37,0,0,Math.PI*2);c.fill();c.stroke();
      };
      if(on){
        if(!spent)ring(x,157,55);
        ring(80,175,34);ring(97,117,31);
      }
      unit('melee',80,175,.67,false);unit('ranged',97,117,.62,false);
      unit('ranged',333,137,.68,false,true);
      const arrow=(t*2.55)%1;
      if(on){
        c.strokeStyle='#ff997a';c.lineWidth=2;c.beginPath();
        c.moveTo(319-109*arrow,109+11*arrow);c.lineTo(300-109*arrow,110+11*arrow);c.stroke();
      }
      if(spent){
        const f=Math.min(1,(t-1.54)*2.7);
        for(const [u,v,n] of [[80,139,60],[97,75,36]]){
          c.fillStyle=jade;c.beginPath();c.arc(x+(u-x)*f,121+(v-121)*f-36*Math.sin(f*Math.PI),4,0,Math.PI*2);c.fill();
          if(f===1){c.textAlign='center';c.font='bold 16px Microsoft YaHei';c.fillText('+'+n,u,v-7)}
        }
      }
      c.fillStyle='#493429';c.fillRect(140,66,74,6);
      c.fillStyle=ink;c.fillRect(141,67,spent?0:72*meter,4);
      c.textAlign='right';c.font='bold 16px Microsoft YaHei';
      c.fillText(give?'还愿 · 交盾救普通兵':'守满 · 明王继续承伤',386,22);
      c.font='13px Microsoft YaHei';c.fillText(give?'再按 E · 4.25 格内最多两人':'不再按 E · 护体持续 5 秒',386,42);
      c.textAlign='center';c.fillText(spent?'自身护体消失 · 友军护体保留':'金身承伤 · 蓄莲 '+Math.round(96*meter)+'/96',200,201);
    }else if(cast.lava){
      const ink=cut?'#ffc172':'#bde5df',hot=t>=1.47;
      const wave=Math.max(0,Math.min(1,(t-.42)/1.05));
      if(cut){
        unit('seeker',154,135,.61,false);
        unit('ranged',162,179,.62,false);
        c.save();c.translate(278,128);c.transform(1,0,-.38,1,0,0);
        c.strokeStyle=ink;c.lineWidth=1.8;c.fillStyle=hot?'#ba411cb0':'#ffcc8326';
        if(!hot)c.setLineDash([5,3]);
        c.fillRect(-21,-49,42,98);c.strokeRect(-21,-49,42,98);c.restore();
        if(hot)for(let i=0;i<14;i++){
          const u=229+i*3.25,v=175-i*7;
          c.strokeStyle=i%2?'#ffdb77':'#fa6b2b';c.lineWidth=3;c.beginPath();
          c.moveTo(u+12,v);c.lineTo(u+16,v-13-6*Math.sin(i+clock*11));c.stroke();
        }
        unit('ranged',293+wave*63,106,.6,wave>0&&wave<1,true);
        unit('heavy',274-wave*8,143,.64,false,true);
        unit('melee',356-80*Math.min(1,Math.max(0,delta/1.16)),174,.62,delta>0,true);
        if(!hot){
          c.fillStyle='#ffce69';c.beginPath();c.arc(102+176*wave,106-53*Math.sin(Math.PI*wave),7,0,2*Math.PI);c.fill();
        }
      }else{
        unit('ranged',125,141,.62,false);
        unit('melee',320-wave*64,167,.68,wave<1,true);
        unit('flyer',292-wave*57,116,.55,wave<1,true);
        if(delta>=0){
          c.strokeStyle=ink;c.lineWidth=2;
          for(let i=0;i<3;i++){
            c.beginPath();c.ellipse(x,150,90-i*9,33-i*4,0,0,Math.PI*2);c.stroke();
          }
        }
      }
      c.textAlign='right';c.fillStyle=ink;c.font='bold 16px Microsoft YaHei';
      c.fillText(cut?'截流 · 横切援军路线':'近身焚天 · 反击突袭',386,22);
      c.font='13px Microsoft YaHei';
      c.fillText(cut?'预警 1.1 秒 · 留火 3 秒':'4.85 格 · 空地都能打',386,41);
      c.textAlign='center';c.font='bold 14px Microsoft YaHei';
      c.fillText(cut?(hot?'后续援军踏火 · 豪彘追击':'连弩手后撤避开火线'):
        delta>=0?'压阵减速 · 普通兵跟进':'留招等追兵靠近',200,206);
    }else if(cast.ram){
      const ink=charging?'#ffce7b':'#99e4e8',land=charging?250:194;
      const impact=charging?run===1:delta>=0;
      c.strokeStyle=ink;c.lineWidth=2;
      if(charging){
        c.setLineDash([6,4]);c.beginPath();c.moveTo(114,158);c.lineTo(250,158);c.stroke();
        if(impact)c.setLineDash([]);
      }
      const size=charging?78:133;
      c.beginPath();c.ellipse(land,150,size,size*.26,0,0,Math.PI*2);
      c.fillStyle=ink+(impact?'39':'12');c.fill();c.stroke();c.setLineDash([]);
      unit('ranged',charging?40:108,charging?114:91,.95,false);
      if(charging)unit('tower',353,144,.58,false,true);
      else unit('vanguard',97,157,1.16,false,true);
      unit('melee',charging?305:286,172,1.05,false,true);
      if(!charging&&delta>.55){
        c.beginPath();c.moveTo(109,69);c.lineTo(98,121);c.strokeStyle='#f8e89a';c.lineWidth=2.6;c.stroke();
        c.fillStyle='#ff8069';c.fillRect(68,97,59,5);
        c.fillStyle='#172123';c.fillRect(95,97,32,5);
      }else if(impact){
        c.lineWidth=3;c.strokeStyle='#ffca8e';
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          c.beginPath();c.moveTo(land+Math.cos(a)*size*.45,154+Math.sin(a)*size*.14);
          c.lineTo(land+Math.cos(a)*size*.93,150+Math.sin(a)*size*.24);c.stroke();
        }
      }
      c.textAlign='right';c.fillStyle=ink;c.font='bold 16px Microsoft YaHei';
      c.fillText(charging?'冲关 · 右键远处地兵或建筑':'千钧坠 · 原地震击',386,22);
      c.font='13px Microsoft YaHei';
      c.fillText(charging?'0.9 秒蓄力 · 最远前进 5.4 格':'照顾侧后方 · 同时打空地',386,42);
      c.textAlign='center';c.font='bold 14px Microsoft YaHei';
      c.fillText(charging?(impact?'落锤后按 Q 凿山':run?'冲关途中可被拦截':'坚阵护住起步处的连弩'):
        delta>.55?'连弩追击破甲目标':impact?'原地震击 · 山崩破甲':'让敌人靠近再出手',200,206);
    }else if(cast.edict){
      const mark=Math.floor(clock/2.65)%2===0,ink=mark?'#ffcf81':'#a1f4de';
      const glow=delta>=0,one=mark&&delta>.24,two=mark&&delta>.86;
      const shot=(ax,ay,bx,by,color)=>{
        c.strokeStyle=color;c.lineWidth=2.5;c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke();
        c.fillStyle=color;c.beginPath();c.arc(bx,by,4,0,2*Math.PI);c.fill();
      };
      if(mark){
        unit('ranged',166,108,1.04,false);
        unit('melee',220,178,1.2,false);
      }
      const xx=mark?296:266;
      if(glow){
        c.beginPath();c.ellipse(xx,155,42,18,0,0,Math.PI*2);
        c.fillStyle=ink+'2a';c.fill();c.lineWidth=2;c.strokeStyle=ink;c.stroke();
      }
      c.save();
      if(!mark&&delta>.3)c.globalAlpha*=Math.max(0,1-(delta-.3)*2.5);
      unit(mark?'titan':'heavy',xx,153,mark?.81:.95,false,true);
      c.restore();
      if(!mark&&delta>.28&&delta<1.26){
        c.save();c.globalAlpha*=Math.max(0,1-(delta-.28));
        for(let i=0;i<7;i++){
          const angle=i*2*Math.PI/7,dx=Math.cos(angle),dy=Math.sin(angle),r=delta*53;
          shot(xx+dx*r,130+dy*r,xx+dx*(r+5),130+dy*(r+5),ink);
        }
        c.restore();
      }
      if(glow&&delta<.35)shot(99,125,xx-18,115,ink);
      if(one&&delta<.79)shot(176,88,xx-16,112,'#ffae9d');
      if(two)shot(228,157,xx-17,132,'#95e7fa');
      c.fillStyle='#452527';c.fillRect(xx-39,58,78,6);
      c.fillStyle=ink;c.fillRect(xx-39,58,mark?(two?40:glow?63:68):(glow?0:24),6);
      c.textAlign='right';c.fillStyle=ink;c.font='bold 15px Microsoft YaHei';
      c.fillText(mark?'勾名 · 普通战兵接力':'生死簿 · 留给残兵',386,22);
      c.font='13px Microsoft YaHei';c.fillText(mark?'4 秒内两人各主击一次':'不足四成，立即双倍',386,42);
      c.textAlign='center';c.font='bold 14px Microsoft YaHei';
      c.fillText(mark?(two?'合判 · 追加一击':one?'落笔 1/2':'先打半伤'):(delta>.6?'普攻转向下一人':glow?'立即收残':'等到四成以下'),xx,194);
    }else if(cast.blade){
      const siege=Math.floor(clock/2.65)%2===0,ink=siege?'#ffe092':'#8ffade';
      const step=Math.max(0,Math.min(1,(delta+.3)/1.25)),xx=siege?357-step*49:302;
      const ring=(px,py,w)=>{
        c.beginPath();c.ellipse(px,py,w,w*.39,0,0,Math.PI*2);
        c.fillStyle=ink+'26';c.fill();c.lineWidth=2;c.strokeStyle=ink;c.stroke();
      };
      if(delta>=0)ring(264,151,83);
      unit(siege?'tower':'mage',262,145,siege?.86:1.14,false,true);
      unit('heavy',xx,173,.92,siege&&step>0&&step<1,true);
      if(!siege){
        unit('melee',218,170,1.1,false,true);
        if(delta>.25){
          const dx=Math.min(1,(delta-.25)*1.6);
          unit('sage',131+dx*26,187,.68,dx<1);
          if(dx===1){
            c.lineWidth=2;c.strokeStyle=ink;c.beginPath();c.moveTo(160,164);c.lineTo(215,149);c.stroke();
          }
        }
      }
      if(delta>=0){
        if(siege){
          // Show the three paths throughout the warning, then meet their endpoints.
          const fall=Math.min(1,Math.max(0,(delta-1.1)/.4));
          for(let i=0;i<3;i++){
            const px=211+i*50,py=73+fall*(i===2?98:66);
            c.strokeStyle='#fff6cc';c.lineWidth=2.3;c.beginPath();
            c.moveTo(px,py-17);c.lineTo(px,py+5);c.moveTo(px-6,py-12);c.lineTo(px+6,py-12);c.stroke();
          }
        }else for(const [px,py] of [[218,170],[262,145],[302,173]])ring(px,py,23);
      }
      c.fillStyle=ink;c.textAlign='right';c.font='bold 15px Microsoft YaHei';
      c.fillText(siege?'分锋 · 点建筑':'剑域 · 点战兵',383,23);
      c.font='13px Microsoft YaHei';
      c.fillText(siege?'1.5 秒内进圈，每人挡一剑':'立即破甲，普通剑阵接手',383,43);
    }else if(cast.eclipse){
      const relay=Math.floor(clock/2.65)%2===0,phase=Math.max(0,Math.min(1,delta/1.05));
      const xx=relay?179+109*phase:176,fx=relay?339:224;
      const sealed=delta>=0&&(!relay||phase>.87),ink=relay?'#ffdb75':'#ff997f';
      const mark=(px,py,r)=>{
        c.beginPath();c.ellipse(px,py,r,r*.4,0,0,Math.PI*2);
        c.fillStyle=ink+'20';c.fill();c.lineWidth=2;c.strokeStyle=ink;c.stroke();
      };
      if(delta>=0){
        if(relay)mark(xx,184,60);
        else mark(119,154,142);
        if(sealed){mark(fx,145,24);if(!relay)mark(248,183,23)}
      }
      unit('mage',fx,145,1.02,false,true);
      if(!relay)unit('ranged',248,183,.95,false,true);
      unit('melee',xx,184,1,relay&&phase>0&&phase<1);
      c.textAlign='right';c.fillStyle=ink;c.font='bold 15px Microsoft YaHei';
      c.fillText(relay?'传啸 · 先开再追':'吞声 · 近身打断',386,23);
      c.font='13px Microsoft YaHei';
      c.fillText(relay?'普通赤尾驳绕到医官身边':'敌战兵进入 4 格',386,44);
      if(sealed){c.textAlign='center';c.font='bold 14px Microsoft YaHei';c.fillText('禁法 2 秒',fx,72)}
    }else if(cast.sidereal){
      const pulse=delta>=1.08,ink=pulse?'#a8ffda':'#ffda84';
      const left=delta>=0&&!pulse||pulse&&!change,right=pulse&&change;
      const mark=(xx,yy,color)=>{
        c.strokeStyle=color;c.lineWidth=2;
        c.beginPath();c.ellipse(xx,yy,21,10,0,0,Math.PI*2);c.stroke();
        c.fillStyle=color+'25';c.fill();
      };
      if(delta>=0){
        c.save();c.strokeStyle=ink;c.fillStyle=ink+'18';c.lineWidth=1.7;
        c.setLineDash(pulse?[]:[5,4]);
        c.beginPath();c.ellipse(x,y,103,47,0,0,Math.PI*2);c.fill();c.stroke();
        c.restore();
        if(left){mark(38,141,ink);mark(62,184,ink)}
        if(right){mark(337,145,ink);mark(344,183,ink)}
      }
      unit('melee',38,141,.95,false);
      unit('ranged',62,184,1.03,false);
      unit('flyer',337,145,.78,false);
      unit('ranged',344,183,1.03,false);
      if(pulse){
        c.fillStyle=ink;c.textAlign='center';c.font='bold 14px Microsoft YaHei';
        c.fillText('Q −3 秒',change?336:48,66);
      }
      c.textAlign='right';c.fillStyle=ink;c.font='bold 15px Microsoft YaHei';
      c.fillText(change?'换阵 · 转向侧翼':'留队 · 续速六秒',385,24);
      c.font='13px Microsoft YaHei';
      c.fillText(delta<0?'前排先接战':pulse?'第二轮 · 移星':'齐射后 '+(3-3*delta/1.08).toFixed(1)+' 秒换阵',385,45);
    }else if(cast.finale){
      // The shell stays at the point of departure while the emperor walks.
      const ink=exit?'#8cf6cb':'#ffd184',cx=176,cy=159,flash=delta>1.08&&exit;
      const xx=298-Math.max(0,Math.min(1,delta+.36))*65;
      c.strokeStyle=ink;c.lineWidth=2;
      if(delta>=0){
        c.setLineDash(delta<1.08?[7,4]:[]);
        c.beginPath();c.ellipse(cx,cy,93,40,0,0,Math.PI*2);c.fillStyle=ink+'19';c.fill();c.stroke();
        c.setLineDash([]);
        if(flash){
          c.save();c.translate(cx,cy);
          CombatFX.draw(c,{type:'skill',kind:'storm',age:delta-1.08,duration:.55,radius:2,shattered:true,race:r,unit:type,team},0,0);
          c.restore();
        }
      }
      unit('melee',xx,cy-21,1.13,delta<.64,true);
      unit('melee',218,cy+31,1.16,false);
      if(delta>=0&&delta<.33){
        c.save();c.translate(cx,cy);
        CombatFX.draw(c,{type:'shot',kind:cast.kind,age:delta,duration:.33,race:r,unit:type,team},xx-cx,-21);
        c.restore();
      }
      c.font='bold 15px Microsoft YaHei';c.fillStyle=ink;c.textAlign='right';
      c.fillText(exit?(flash?'提前碎骨 · 阵亡不再触发':'撤出 · 锁魂差接应'):'留阵 · 保留阵亡碎骨',385,25);
      c.font='13px Microsoft YaHei';
      c.fillText(delta<0?'末场 · 3 秒后结算':delta<1.08?'留骨 '+(3-3*delta/1.08).toFixed(1)+' 秒':'结算',385,47);
    }else if(cast.bulwark){
      const front=Math.floor(clock/2.65)%2===0,ready=delta>=.6;
      const ink=front?'#92edd6':'#ffaf7a',ax=57,ay=172,rx=front?345:137,ry=front?156:90;
      const hit=ready&&front,ex=hit?x+32:ax,ey=hit?y-12:ay-15;
      unit('ranged',ax,ay,1.25,false);
      unit('ranged',rx,ry,1.18,!front,true);
      c.strokeStyle=ink;c.fillStyle=ink+'1d';c.lineWidth=2;
      if(!ready)c.setLineDash([5,4]);
      if(delta>=0){
        c.beginPath();c.ellipse(x,y,65,21,0,0,Math.PI*2);c.fill();c.stroke();
        c.beginPath();c.moveTo(rx,ry-16);c.lineTo(ex,ey);c.stroke();
        if(ready){
          const q=Math.min(1,(delta-.6)/.55);
          c.fillStyle=ink;c.beginPath();c.arc(rx+(ex-rx)*q,ry-16+(ey-ry+16)*q,5,0,Math.PI*2);c.fill();
        }
      }
      c.font='bold 15px Microsoft YaHei';c.fillStyle=ink;c.textAlign='left';
      c.fillText(front?(ready?'玄武接箭 · 月轮撤回':'正面 · 挡住射线'):'侧击 · 绕过玄武',front?15:252,26);
    }else if(cast.swoop){
      const flank=Math.floor(clock/2.65)%2===0,ready=delta>=1.2;
      const ink=flank?'#85edd2':'#ffc288',ax=flank?328:155,ay=191;
      const ray=(a,b,d,e)=>{
        c.beginPath();c.moveTo(a,b);c.lineTo(d,e);c.stroke();
      };
      c.strokeStyle=ink;c.fillStyle=ink+'20';c.lineWidth=2;
      if(delta>=0){
        if(!ready)c.setLineDash([5,4]);
        ray(x,147,tx,y);ray(tx,y,ax,ay);c.setLineDash([]);
        c.beginPath();c.ellipse(tx,y,30,13,0,0,Math.PI*2);c.fill();c.stroke();
      }
      unit('ranged',tx,y,1.18,false,true);
      unit('ranged',tx+56,y-48,.93,false,true);
      unit('melee',ax,ay,1.1,false);
      if(ready){
        if(flank){
          c.lineWidth=3;ray(tx-11,84,tx+11,100);ray(tx+11,84,tx-11,100);
          c.lineWidth=1.5;ray(tx+11,130,ax-5,167);
        }else{
          c.strokeStyle='#fd886f';c.lineWidth=2.25;ray(tx-15,130,x+32,84);
        }
      }
      c.font='bold 15px Microsoft YaHei';c.fillStyle=ink;c.textAlign='center';
      c.fillText(flank?(ready?'熏目 · 改打地兵':'侧翼 · 与驳夹击'):(ready?'夹角不足 · 仍能对空':'正面 · 压阵仍生效'),260,25);
    }else if(cast.batter||cast.breach){
      const fort=cast.batter||Math.floor(clock/2.65)%2===0,ink=fort?'#ffcc77':'#89efe2';
      const lit=delta>=.8,mid=280,ground=157;
      const ray=(a,b,x,y)=>{
        c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke();
      };
      if(delta>=0&&cast.breach){
        c.strokeStyle=ink;c.fillStyle=ink+'1d';c.lineWidth=1.9;
        if(!lit)c.setLineDash([6,4]);
        c.beginPath();c.ellipse(mid,ground,fort?55:103,fort?26:45,0,0,Math.PI*2);c.fill();c.stroke();
        c.setLineDash([]);
      }
      if(fort){
        unit('tower',mid,ground,.84,false,true);
        unit('ranged',cast.batter?197:173,179,1,false);
        if(cast.breach&&lit){
          c.strokeStyle=ink;c.lineWidth=2.4;ray(187,150,mid,107);
          c.strokeStyle='#ff8158';c.lineWidth=4;ray(265,91,295,121);ray(265,121,295,91);
        }
      }else{
        unit('melee',219,176,1.1,delta<.5);
        for(const [a,b] of [[286,166],[337,131]]){
          unit('ranged',a,b,.96,false,true);
          c.strokeStyle=ink;c.lineWidth=2;
          if(lit){ray(a-6,b-64,a-6,b-50);ray(a+1,b-64,a+1,b-50)}
          else if(delta>.15){c.setLineDash([3,4]);ray(a-10,b-34,223,145);c.setLineDash([])}
        }
      }
      c.fillStyle=ink;c.font='bold 15px Microsoft YaHei';c.textAlign='center';
      c.fillText(cast.batter?'叩关 · 拆楼':fort?(lit?'封垒 · 停修停火':'点楼 · 等地兵接应'):(lit?'断援 · 各延后 2.2 秒':'点兵 · 护住前排'),263,33);
    }else if(cast.eye||cast.pursuit){
      const t=Math.max(0,delta),ink='#97f5e4',gold='#ffd679';
      const ring=(x,y,r,h)=>{
        c.beginPath();c.ellipse(x,y,r,h,0,0,2*Math.PI);c.fill();c.stroke();
      };
      c.lineWidth=1.8;c.strokeStyle=ink;c.fillStyle=ink+'1e';
      if(cast.eye){
        if(delta>=0)ring(x,153,159,48);
        const flow=Math.min(1,t/.75);
        for(const [a,b] of [[79,169],[305,146]]){
          unit('melee',a,b,1,delta<0,true);
          if(delta>=0&&flow<1){
            c.beginPath();c.moveTo(a,b-32);c.quadraticCurveTo((a+x)/2,49,x,110);c.stroke();
            c.fillStyle=gold;ring(a+(x-a)*flow,(b-32)*(1-flow)**2+98*flow*(1-flow)+110*flow*flow,5,5);
          }
        }
        c.fillStyle='#152127';c.fillRect(x-30,14,60,7);
        c.fillStyle=ink;c.fillRect(x-29,15,23+30*flow,5);
      }else{
        const at=243,returning=t>=cast.pursuit.delay;
        const pos=at+82*Math.min(1,t/.8)*Math.max(0,1-(returning?t-.8:0)*4);
        if(delta>=0){
          c.setLineDash([6,4]);ring(at,150,84,42);c.setLineDash([]);ring(at,150,44,22);
          c.strokeStyle=returning?gold:ink;c.lineWidth=3;
          c.beginPath();c.moveTo(at,150);c.lineTo(pos,120);c.stroke();
          if(t<.22){c.beginPath();c.moveTo(x+15,y-55);c.lineTo(at,120);c.stroke()}
          c.fillStyle=returning?gold:ink;c.font='bold 15px Microsoft YaHei';c.textAlign='center';
          c.fillText(returning?'踩影回拉':'留影',at,65);
        }
        unit('ranged',pos,150,1,t>0&&t<1.05,true);
        unit('melee',138+62*Math.min(1,t/.55),181,1.04,t<.55);
      }
    }else if(cast.song||cast.wake){
      const lead=!!cast.wake,man=lead?246:281,mid=lead?man:x,at=lead?delta-1.06:delta-.12;
      const moving=lead?delta>.18&&delta<1.08:delta<0||delta>.75;
      const fx=man+(lead?19*Math.min(1,Math.max(0,delta)):Math.max(0,-delta,delta-.75)*57);
      if(lead){
        unit('melee',291,135,1.02,false,true);
        unit('ranged',344,155,.94,false,true);
      }
      const lit=at>=0,ink=lit?'#baffc9':'#95e8ff';
      if(delta>=0){
        c.strokeStyle=ink;c.lineWidth=1.6;c.setLineDash([6,4]);
        c.beginPath();c.ellipse(lead?fx:mid,165,91,36,0,0,2*Math.PI);c.stroke();c.setLineDash([]);
      }
      unit('ranged',lead?198:123,183,.98,false);
      unit('melee',fx,174,1.06,moving);
      for(const [xx,yy] of [[fx,174],[lead?198:123,183]]){
        c.fillStyle='#041c22';c.fillRect(xx-18,yy-62,36,5);
        c.fillStyle=lit?'#92f2ac':'#ffc576';c.fillRect(xx-17,yy-61,lit?30:14,3);
        if(lit){
          c.fillStyle='#baffc9';c.font='bold 15px sans-serif';c.textAlign='center';
          c.fillText('+23',lead?xx:xx+(xx<x?-20:20),yy-72-16*Math.min(1,at));
        }
      }
      if(lead&&delta>0){
        c.font='bold 20px sans-serif';c.fillStyle=ink;
        c.fillText('♪',fx-22,98+Math.sin(clock*8)*4);
      }
    }else if(cast.thunder||cast.stomp){
      const echo=cast.thunder,ink=echo?'#ffc979':'#ffac8d';
      const shift=echo?Math.min(1,Math.max(0,(delta-echo.delay)*4.4)):0;
      const tx=echo?239:233,ty=146;
      if(delta>=0){
        const x0=echo?tx:x,y0=echo?ty:y;
        c.lineWidth=1.8;c.strokeStyle=ink;c.fillStyle=ink+'1d';
        if(echo&&delta<echo.delay)c.setLineDash([7,5]);
        c.beginPath();c.ellipse(x0,y0,echo?80:195,echo?47:53,0,0,2*Math.PI);c.fill();c.stroke();c.setLineDash([]);
        if(echo){
          const pulse=Math.min(delta/echo.delay,1);
          c.beginPath();c.ellipse(tx,ty,pulse*78,pulse*46,0,0,2*Math.PI);c.stroke();
          for(const [dx,dy] of [[-36,-32],[60,20]]){
            c.beginPath();c.moveTo(tx+dx,ty+dy);c.lineTo(tx+dx*1.65,ty+dy*1.65);c.stroke();
          }
        }
      }
      unit('ranged',tx-36-39*shift,ty-32-18*shift,1.05,shift>0,true);
      unit('melee',tx,ty,1.28,false,true);
      unit('mage',tx+60+56*shift,ty+20+15*shift,1.06,shift>0,true);
      if(echo)unit('melee',155+Math.max(0,delta-.6)*41,190,1.1,delta>.6);
      else{
        const leap=Math.max(0,Math.min(1,(delta-.42)/.58));
        unit('warden',148+57*leap,194-10*Math.sin(leap*Math.PI),1.02,leap>0&&leap<1);
        if(delta>=.08){
          c.fillStyle='#081821';c.fillRect(tx-23,ty-69,46,6);
          c.fillStyle='#ffab81';c.fillRect(tx-22,ty-68,leap===1?12:21,4);
          if(leap===1){
            c.strokeStyle='#ffe694';c.lineWidth=2.5;
            for(const dy of [0,6,12]){
              c.beginPath();c.moveTo(tx+4,ty-22+dy);c.lineTo(tx-24,ty-6+dy);c.stroke();
            }
          }
        }
      }
      const note=echo?(delta<0?'点名前排':delta<echo.delay?'震心留在原位':'护卫被震开'):delta<0?'等守军集结':delta<.95?'踏雷压低血量':'猎狼接击伤兵';
      c.fillStyle='#101924eb';c.fillRect(193,7,200,26);
      c.fillStyle=ink;c.textAlign='center';c.font='bold 14px "Microsoft YaHei",sans-serif';c.fillText(note,293,25);
    }else if(cast.skyway||cast.ember){
      const sweep=cast.skyway,dodge=Math.min(1,Math.max(0,(delta-.12)/.83)),
        aimed=sweep||delta>.26,ink=delta>=1.1?'#87f4ff':'#ffdc7e';
      if(sweep&&delta>=0){
        c.fillStyle=delta>=1.1?'#80edff42':'#ffdf7921';
        c.strokeStyle=ink;c.lineWidth=1.8;c.setLineDash(delta<1.1?[6,4]:[]);
        c.beginPath();c.roundRect(x,y-20,382-x,41,19);c.fill();c.stroke();c.setLineDash([]);
        const nose=x+Math.min(1,delta/1.1)*(371-x);
        c.fillStyle=ink;c.beginPath();c.moveTo(nose,y);c.lineTo(nose-11,y-7);c.lineTo(nose-11,y+7);c.fill();
      }
      unit('melee',tx,y,.95,false,true);
      if(sweep){
        unit('ranged',352,y+9,.91,false,true);
        unit('ranged',314,y-18-65*dodge,.86,dodge>0&&dodge<1,true);
        if(delta>=1.1){
          c.strokeStyle=ink;c.lineWidth=2;
          c.beginPath();c.ellipse(352,y+9,26,10,0,0,Math.PI*2);c.stroke();
        }
      }else unit('ranged',348,y-38,1,false,true);
      if(aimed){
        c.fillStyle='#ffb455';c.strokeStyle='#fff3a0';c.lineWidth=1;
        c.beginPath();c.moveTo(tx,y-61);c.lineTo(tx+6,y-50);c.lineTo(tx,y-45);c.lineTo(tx-6,y-50);c.closePath();c.fill();c.stroke();
      }
      const note=sweep?(delta<0?'火引就绪':delta<1.1?'横移避开虚线':'留在线上 · 射程 3 格'):aimed?'主目标留下火引':'流火溅射';
      c.fillStyle='#101924ef';c.fillRect(207,7,185,26);
      c.fillStyle=ink;c.textAlign='center';c.font='bold 14px "Microsoft YaHei",sans-serif';c.fillText(note,300,25);
    }else if(cast.convoy){
      const close=Math.min(1,Math.max(0,(delta-.6)/.55)),run=Math.max(0,delta-1.15)*150;
      for(const [kind,xx,yy,z] of [['sage',49,119,1.13],['titan',67,182,1.06]]){
        const ax=xx+close*82+run;
        if(delta>=0){
          if(delta<.6)c.setLineDash([5,5]);
          c.strokeStyle=close<1?'#9af5d7':'#ffdc78';c.lineWidth=2;
          c.beginPath();c.moveTo(ax,yy-8);c.lineTo(x,y-9);c.stroke();c.setLineDash([]);
          c.beginPath();c.ellipse(ax,yy-3,26,9,0,0,2*Math.PI);c.stroke();
        }
        unit(kind,ax,yy,z,delta>.6);
      }
    }else{
      unit('ranged',x+87,y-45,1.29,false);
      unit('tower',tx+22,y-8,.92,false,true);
      c.lineWidth=2;c.strokeStyle='#ffcb92';
      if(delta>.3){c.beginPath();c.ellipse(tx+22,y-4,46,15,0,0,Math.PI*2);c.stroke()}
      const p=Math.min(1,Math.max(0,(delta-.7)/.65));
      c.setLineDash([5,4]);c.beginPath();c.moveTo(tx+14,y-63);
      c.lineTo(delta>.3?x:x+87,delta>.3?y-48:y-72);c.stroke();c.setLineDash([]);
      if(p>0){
        c.fillStyle='#fff5b2';c.beginPath();c.arc(tx+14-(span+14)*p,y-63+15*p,5,0,Math.PI*2);c.fill();
      }
    }
    c.restore();
  }else if(cast?.starCut||cast?.plume){
    const ax=x+89,ay=y-1,kind='vanguard',hp=DATA.races[r].defs[kind].hp;
    const start=cast.plume?.delay||.35;
    c.save();
    if(cast.plume&&delta>=0){
      c.lineWidth=2;c.strokeStyle='#ffc8f3';
      if(delta<start)c.setLineDash([5,5]);
      c.beginPath();c.moveTo(x+17,y-27);c.lineTo(ax,ay-25);c.stroke();
      c.setLineDash([]);c.beginPath();c.ellipse(ax,ay,23,8,0,0,Math.PI*2);c.stroke();
    }
    c.save();c.translate(ax,ay);c.scale(1.27,1.27);
    Art.draw(c,{id:7,race:r,type:kind,team,hp,maxHp:hp,face:1,order:{type:'hold'},
      progress:1,lastStrike:delta>start?clock-delta+start:-10,moving:false,attackCd:delta>start?1:0},clock,true);
    c.restore();
    if(cast.starCut){
      c.strokeStyle='#89f0fe';c.lineWidth=2;
      c.beginPath();c.ellipse(tx,y,22,9,0,0,Math.PI*2);c.stroke();
    }
    if(delta>=start&&delta<start+.55){
      const p=Math.min(1,(delta-start)*2.5);
      c.beginPath();c.moveTo(ax+12,ay-28);c.lineTo(ax+12+(tx-ax-12)*p,ay-28);
      c.strokeStyle='#76fff2';c.lineWidth=2;c.stroke();
    }
    if(cast.plume&&delta>.76){
      const u=Math.min(1,(delta-.76)/.5),x2=ax+u*(tx-ax),y2=ay-41-42*Math.sin(u*Math.PI);
      c.save();c.translate(x2,y2);c.rotate(-.9+u*1.9);
      c.fillStyle='#fff1bc';c.strokeStyle='#ef89aa';c.lineWidth=1.8;
      c.beginPath();c.moveTo(-23,0);c.lineTo(-3,-4);c.lineTo(18,0);c.lineTo(-3,4);c.closePath();c.fill();c.stroke();
      c.beginPath();c.moveTo(-12,-7);c.lineTo(-12,7);c.stroke();c.restore();
    }
    c.restore();
  }else if(cast&&mode==='skill'&&d.advanced?.lure){
    // The snake stays in the wind and poisons the target before the E demo.
    const hp=DATA.races[r].defs.vanguard.hp,ax=91,ay=y-9;
    c.save();c.translate(ax,ay);c.scale(1.36,1.36);
    Art.draw(c,{id:2,race:r,type:'vanguard',team,hp,maxHp:hp,face:1,order:{type:'hold'},hero:false,
      progress:1,lastStrike:delta>.5?clock-delta+.5:-10,moving:false,attackCd:delta>.5?1:0,furyTime:delta>0?1:0},clock,true);
    c.restore();
    target(c,326,y,clock,Math.max(0,1-Math.abs(delta-1)*4));
    if(delta>.5&&delta<1.4){
      c.save();
      const p=Math.min(1,(delta-.5)*2);
      for(let i=0;i<6;i++){
        const u=Math.max(0,p-i*.026);
        c.fillStyle=i?'#73c981bb':'#c4ff84';
        c.beginPath();c.arc(ax+10+u*(316-ax),ay-15-Math.sin(Math.PI*u)*55,5-i*.55,0,Math.PI*2);c.fill();
      }
      c.restore();
    }
  }else if(cast?.lure){
    // The target's attack bends towards its neighbour after the warning.
    const ax=x+84,ay=y-8,bx=358,by=y-49;
    target(c,ax,ay,clock,Math.max(0,1-Math.abs(delta-.2)*5));
    target(c,bx,by,clock,Math.max(0,1-Math.abs(delta-1.13)*4));
    c.save();
    if(delta>=0){
      c.strokeStyle='#ffca76';c.lineWidth=2;
      if(delta<cast.lure.delay)c.setLineDash([5,4]);
      c.beginPath();c.ellipse(ax,ay,21,8,0,0,Math.PI*2);c.stroke();c.setLineDash([]);
      c.fillStyle='#ff925a';
      for(let i=0;i<4;i++){
        c.beginPath();c.arc(ax+Math.cos(clock*7+i*1.57)*19,ay-8-i*3,2.5,0,Math.PI*2);c.fill();
      }
    }
    if(delta>=cast.lure.delay){
      const p=Math.min(1,(delta-cast.lure.delay)/.53);
      const xx=ax+2*p*(1-p)*(-53)+p*p*(bx-ax),yy=ay-26-130*p*(1-p)+p*p*(by-ay);
      c.beginPath();c.moveTo(ax,ay-26);c.quadraticCurveTo(ax-53*p,ay-26-65*p,xx,yy);
      c.strokeStyle='#ffe7ad';c.lineWidth=2.8;c.stroke();
      c.fillStyle='#ffac69';c.beginPath();c.arc(xx,yy,5,0,Math.PI*2);c.fill();
    }
    c.restore();
  }else if(cast?.bar||cast?.brace){
    // The rear archer of a Q demo becomes the second endpoint (a shield)
    // in the E demo. The gate goes solid only after the warning.
    const gate=cast.bar,kind=gate?'melee':'ranged',ax=gate?352:74;
    const hp=DATA.races[r].defs[kind].hp;
    if(gate&&delta>=0){
      c.save();c.strokeStyle='#ffdf81';c.lineWidth=3;
      if(delta<gate.delay)c.setLineDash([8,6]);
      c.beginPath();c.moveTo(x,y);c.lineTo(ax,y);c.stroke();
      c.setLineDash([]);
      for(let i=1;i<6;i++){
        const xx=x+(ax-x)*i/6;
        c.beginPath();c.moveTo(xx,y-6);c.lineTo(xx,y+6);c.stroke();
      }
      c.restore();
    }
    c.save();c.translate(ax,y);c.scale(1.15,1.15);
    Art.draw(c,{id:2,race:r,type:kind,team,hp,maxHp:hp,face:gate?-1:1,order:{type:'hold'},
      progress:1,lastStrike:-10,moving:false,guardTime:gate&&delta>0?1:0},clock,true);
    c.restore();
    const advance=Math.min(1,Math.max(0,(delta+.9)/1.7));
    const push=Math.min(1,Math.max(0,(delta-.38)/.22));
    target(c,x+84+(gate?0:54*push*(2-push)),y-(gate?64-60*advance:5),clock,
      Math.max(0,1-Math.abs(delta-(gate ? .8 : .38))*5));
    if(gate&&delta>=.8){
      c.save();c.strokeStyle='#ffdc7d';c.lineWidth=2;
      c.beginPath();c.ellipse(x+84,y-4,22,8,0,0,Math.PI*2);c.stroke();c.restore();
    }
  }else if(area)target(c,x+84,y-8,clock,delta>.06&&delta<.4?1-(delta-.06)/.34:0);
  if(fight&&!cast?.lamp&&!cast?.dew&&!cast?.flood&&!cast?.miasma&&!cast?.rivet&&!cast?.craft&&!cast?.watchfire&&!cast?.reap&&!cast?.zenith&&!cast?.cinders&&!cast?.recoil&&!cast?.school&&!cast?.draft&&!cast?.wingcut&&!cast?.edict&&!cast?.blade&&!cast?.finale&&!cast?.swoop&&!cast?.batter&&!cast?.breach&&!cast?.pursuit&&!cast?.wake&&!cast?.thunder&&!cast?.stomp&&!cast?.toll&&!cast?.skyway&&!cast?.ember){
    for(const [a,b] of others.slice(0,multi))target(c,tx+a,y+b,clock,delta>.4&&delta<.72?1-(delta-.4)/.32:0);
    target(c,tx,y,clock,delta>.28&&delta<.62?1-(delta-.28)/.34:0)
  }
  const [ww,ht,bot]=Art.extent(type,d.air,isHero),scale=b?Math.min(1.6,157/(ht+bot*.48+(stage?17:0)),(fight?190:250)/(2*ww)):Math.min(2.24,(y-7)/(ht+(isHero?17:0)),167/(2*ww));
  const step=!b&&!cast?.lamp&&!cast?.dew&&!cast?.flood&&!cast?.miasma&&!cast?.rivet&&!cast?.craft&&!cast?.watchfire&&!cast?.reap&&!cast?.zenith&&!cast?.cinders&&!cast?.recoil&&!cast?.school&&!cast?.draft&&!cast?.wingcut&&!cast?.paper&&!cast?.patch&&!cast?.lotus&&!cast?.lava&&!cast?.ram&&t<.9;
  c.save();c.translate(x-(step?(1-t/.9)*24:0),y-(b?bot*scale*.48:0));const zoom=cast?.lamp||cast?.dew||cast?.flood||cast?.miasma||cast?.rivet||cast?.craft?scale*.63:cast?.watchfire||cast?.reap?scale*.67:cast?.zenith||cast?.cinders?scale*.63:cast?.recoil||cast?.school?scale*.62:cast?.wingcut||cast?.draft?scale*.68:cast?.paper||cast?.patch?scale*.54:cast?.lotus?scale*.72:cast?.lava?scale*.7:cast?.ram?scale*.68:cast?.edict?scale*.67:cast?.blade?scale*.72:cast?.eclipse?scale*.64:cast?.sidereal?scale*.73:cast?.finale?scale*.76:cast?.stomp?scale*.78:scale;c.scale(zoom,zoom);
  Art.draw(c,{id:1,race:r,type,team,building:b,air:d.air,hp:d.hp,maxHp:d.hp,progress:stage?.progress??1,completedAt:stage?.completedAt,face:escort&&flight>0||draft>0||retreat>0||cast?.convoy&&delta>0&&delta<1.15||cast?.wake&&delta>.45?-1:1,
    hero:isHero,lastUltimate:isHero?clock-delta:-10,moving:step||flight>0&&flight<1||draft>0&&draft<1||!!cast?.patch&&t<1.46||run>0&&run<1||drift>0&&drift<1||retreat>0&&retreat<1||!!cast?.convoy&&delta>0||!!cast?.wake&&delta>.45,order:{type:step?'move':'idle'},attackCd:delta>0&&delta<.45?d.period:0,lastStrike:b&&!fight?-10:clock-delta,
    guardTime:cast&&['guard','aegis'].includes(cast.kind)&&delta>0?1:0,furyTime:cast&&cast.kind==='fury'&&delta>0?1:0},clock,true);
  c.restore();
  if(stage){
    c.fillStyle='#aac7bc40';c.fillRect(77,203,246,2);
    c.fillStyle=hue;c.fillRect(77,203,246*stage.progress,2);
    c.font='12px "Microsoft YaHei","Han",sans-serif';c.textAlign='center';
    c.fillText(stage.progress<1?Math.floor(100*stage.progress)+'%':
      clock-stage.completedAt<Art.architecture.duration(type)?'落成':'运行',355,208);
  }
  if(delta>=0&&delta<1.48&&(fight||cast)&&!cast?.lamp&&!cast?.dew&&!cast?.flood&&!cast?.miasma&&!cast?.rivet&&!cast?.craft&&!cast?.watchfire&&!cast?.reap&&!cast?.zenith&&!cast?.cinders&&!cast?.recoil&&!cast?.school&&!cast?.draft&&!cast?.wingcut&&!cast?.paper&&!cast?.patch&&!cast?.lotus&&!cast?.lava&&!cast?.ram&&!cast?.edict&&!cast?.blade&&!cast?.eclipse&&!cast?.sidereal&&!cast?.finale){
    c.save();c.translate(x,y-(b?bot*scale*.48:0));
    const fx={type:cast?mode:'strike',kind:cast?.kind,attack,team,race:r,unit:type,air:d.air,
      age:delta,duration:isHero ? 1.16 : cast ? .84 : .43,radius:1.8,empowered:!!cast};
    const z=b?1:cast?1.08:Math.min(1.56,scale);
    c.scale(z,z);
    const v=(b?bot*scale*.48:0)/z;
    if(aimed){
      if(delta<.38)CombatFX.draw(c,{...fx,type:'shot',attack:null,duration:.38},span/z,v);
      if(delta>.26&&delta<.26+fx.duration){
        c.save();c.translate(span/z,v);CombatFX.draw(c,{...fx,age:delta-.26,radius:1.1},0,0);c.restore()
      }
    }else if(delta<fx.duration)CombatFX.draw(c,fx,span/z,v);
    for(const [a,b] of others.slice(0,multi)){
      const arc=aimed||attack==='moon'||attack==='lightning'||attack==='s_avatar';
      const start=arc ? .27 : .09;
      if(delta<start||delta>=start+.4)continue;
      c.save();if(arc)c.translate(span/z,v);
      CombatFX.draw(c,{...fx,type:'strike',age:delta-start,duration:.4,attack:aimed?'lightning':attack,air:!arc&&d.air,secondary:true},(a+(arc?0:span))/z,b/z+(arc?0:v));
      c.restore()
    }
    c.restore()
    if(sig){
      const hostile=area||sig.scope==='hits'||sig.scope==='impact',u=(delta-(aimed ? .24 : 0))/.8;
      const show=(a,b)=>{c.save();c.translate(a,b);CombatFX.seal(c,sig.action,u);c.restore()};
      if(hostile){
        const x2=area?x+84:tx;
        show(x2,y-(area?39:31));
        for(const [a,b] of others.slice(0,multi))show(x2+a,y+b-31)
      }else show(x+28,y-(d.air?70:45))
    }
  }
  c.restore()
}
function open(back,race=UI.S.race,showPaths=false,player=null,initial=null){
  const {$,modal,pic,renderPics,stats,cost}=UI;
  let r=race,idx=1,mode='',began=0,last=-100,pathsVisible=showPaths,techSnapshot='';
  modal('四族异闻录',`
    <div id="atlasHeader">
      <div class="tabs" id="factions" aria-label="选择种族"></div>
      <div id="atlasMode">
        <button id="atlasUnits">${icon('book')}兵种建筑</button>
        <button id="atlasPaths">${icon('lan')}科技路线</button>
      </div>
    </div>
    <section id="codexBody">
      <div id="catalog"><div id="blurb"></div><div id="roster"></div></div>
      <div id="character">
        <button type="button" id="toRoster">‹　返回目录</button>
        <div class="codexStage">
          <canvas id="display" width="800" height="428"></canvas>
          <button id="hearUnit" aria-expanded="false" aria-controls="codexSpeech">${icon('sound')}语音试听</button>
          <div id="codexSpeech" role="group" aria-label="语音试听" hidden>
            <div class="speakers">
              <button id="recruitVoice"></button><button id="heroVoice"></button>
              <button id="hideSpeech" title="返回动作演示" aria-label="关闭语音试听">${icon('close')}</button>
            </div>
            <div id="speechChoices"></div>
          </div>
        </div>
        <div id="exhibit"></div><div id="entry"></div>
      </div>
    </section>
    <section id="techAtlas" hidden></section>`,back,true);
  const box=$('panel'),view=$('display'),c=view.getContext('2d');
  const factions=$('factions'),roster=$('roster'),entry=$('entry'),tree=$('techAtlas');
  const body=$('codexBody'),catalog=$('catalog'),character=$('character');
  const hear=$('hearUnit'),speech=$('codexSpeech'),choices=$('speechChoices');
  const speakers=[$('recruitVoice'),$('heroVoice')];
  let impactAt=0;
  function closeSpeech(focus=false){
    if(speech.hidden)return;
    Sound.stopPreview?.();
    speech.hidden=true;hear.hidden=false;hear.setAttribute('aria-expanded','false');
    if(focus)hear.focus({preventScroll:true});
  }
  function listenAs(hero){
    impactAt=0;
    const type=all[idx],d=DATA.races[r].defs[type];
    hear.hidden=true;hear.setAttribute('aria-expanded','true');speech.hidden=false;
    speakers.forEach((btn,j)=>{
      btn.textContent=j?d.heroTitle:d.name;
      btn.setAttribute('aria-pressed',String(!!j===hero));
    });
    const actions=hero?['select','move','attack','promote','e','repeat']:['select','move','attack','ready','q','repeat'];
    const labels=['选中','移动','攻击',hero?'晋升':'出场',hero?'英雄技':'战技','彩蛋'];
    choices.innerHTML=labels.map((label,j)=>`<button data-voice="${actions[j]}">${label}</button>`).join('');
    const play=j=>{
      Sound.reply(r,type,actions[j],{hero,story:false,preview:true});
      [...choices.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===j)));
    };
    [...choices.children].forEach((btn,j)=>btn.onclick=()=>play(j));
    play(0);
    speakers[+hero].focus({preventScroll:true});
  }
  speakers.forEach((btn,j)=>btn.onclick=()=>listenAs(!!j));
  hear.onclick=()=>listenAs(mode==='advanced');
  $('hideSpeech').onclick=()=>closeSpeech(true);
  speech.onkeydown=event=>{
    if(event.key==='Escape'){event.stopPropagation();event.preventDefault();closeSpeech(true)}
  };
  const showDetail=()=>{
    if(innerWidth<=740)character.scrollIntoView?.({block:'start'});
  };
  $('toRoster').onclick=()=>{
    closeSpeech();
    body.scrollTop=0;
    roster.children[idx].focus?.({preventScroll:true});
    roster.children[idx].scrollIntoView?.({block:'nearest'});
  };
  const tech=()=>player?.race===r?player.tech:null;
  const mark=()=>tech()?`${tech().forge}/${tech().shrine}`:'';
  const routeLink=t=>`<button class="route" data-route="${t}">${DATA.races[r].defs[t].name}</button>`;
  function wireLinks(el){
    el.querySelectorAll('[data-route]').forEach(b=>b.onclick=()=>{
      switchView(false);
      detail(all.indexOf(b.dataset.route));
      showDetail();
    });
    el.querySelectorAll('[data-path]').forEach(b=>b.onclick=()=>switchView(true));
  }
  function switchView(paths){
    impactAt=0;closeSpeech();
    pathsVisible=paths;
    $('codexBody').hidden=paths;
    tree.hidden=!paths;
    for(const [id,active] of [['atlasUnits',!paths],['atlasPaths',paths]]){
      $(id).classList.toggle('active',active);
      $(id).setAttribute('aria-pressed',String(active));
    }
    if(paths)renderPaths();
    box.scrollTop=body.scrollTop=tree.scrollTop=entry.scrollTop=0;
  }
  $('atlasUnits').onclick=()=>switchView(false);
  $('atlasPaths').onclick=()=>switchView(true);

  // Build prerequisite chains from the actual build graph, including cases
  // such as the beast clan's second school which skips the temple entirely.
  function renderPaths(){
    const {defs,paths,resource}=DATA.races[r],levels=tech();
    techSnapshot=mark();
    const school=key=>{
      const d=defs[key],path=paths[key],other=key==='forge'?'shrine':'forge';
      const order=new Set();
      const visit=t=>{if(!order.has(t)){defs[t].requires.forEach(visit);order.add(t)}};
      visit(key);
      const chain=[...order].map(routeLink).join('<i aria-hidden="true">→</i>');
      const node=t=>{
        const unit=defs[t];
        const label=unit.building?'二级主城':unit.tech?'三级主城 + 初阶':'建成可招募';
        return `<button class="schoolNode" data-route="${t}" title="查看${unit.name}详情">
          ${pic(r,t)}<strong>${unit.name}</strong><small>${label}</small>
        </button>`;
      };
      const level=(research,n)=>{
        const done=levels?.[key]>n,blocked=n===1&&levels?.[other]===2;
        const note=done?'已生效':blocked?'已封锁':n?'二选一':'可兼修';
        return `<div class="study${done?' learned':blocked?' barred':''}">
          <div class="rankMark" aria-label="${n?'二阶专精':'初阶'}">${n?'Ⅱ':'Ⅰ'}</div>
          <div class="studyRow">
            <strong>${research.name}</strong><span class="tag">${note}</span>
            <span class="ledger">${cost(research)}</span>
          </div>
          <p>${research.desc}</p>
        </div>`;
      };
      return `<article class="school ${key}">
        <div class="schoolHead"><h3>${path.name}</h3><p>${path.desc} 号令「${path.call.name}」初阶${path.call.bonus}。</p></div>
        <div class="schoolChain">${chain}</div>
        <div class="schoolUnits">${[key,...d.trains].map(node).join('')}</div>
        <div class="buildingPrice">建造${d.name}<span class="ledger">${cost(d)}</span></div>
        <div class="studies">${path.levels.map(level).join('')}</div>
      </article>`;
    };
    tree.innerHTML=`<div class="pathRules">
        <span>${icon('rank')}选主城按 U 升级。二级开放初阶，三级解锁高阶兵与专精。选路线建筑按 D 研究。<b>先完成一支初阶，再排另一支初阶只需一半时间</b>。建成${routeLink('relic')}后，<b>二阶专精二选一</b>。</span>
        <span class="materials">${icon(0)}金矿 ${icon(1)}灵木 ${icon(2)}${resource}</span>
      </div>${school('forge')}${school('shrine')}`;
    renderPics(tree);
    wireLinks(tree);
  }
  function update(){
    box.className='wide catalog race'+r;
    const race=DATA.races[r],defs=race.defs;
    factions.innerHTML=DATA.races.map((f,i)=>`<button class="race${i}${r===i?' active':''}" aria-pressed="${r===i}">${crest(i)}${f.name}<span>${f.title}</span></button>`).join('');
    [...factions.children].forEach((b,i)=>b.onclick=()=>{r=i;update()});
    $('blurb').innerHTML=`<h3>${race.motto}</h3><p>${race.lore}</p>
      <div><b>${race.trait}</b>　${race.rule}</div>
      <div><b>${icon(2)} ${race.resource}</b>　${race.bonus}</div>`;
    roster.innerHTML=all.map(t=>{
      const d=defs[t],key=d.building?t:d.from,path=race.paths[key];
      const flag=path?`<small class="branchFlag ${key}">${path.name}</small>`:'';
      return `<button class="${d.building?'place':'troop'}" data-unit-type="${t}" title="${d.name} · ${d.style}">${pic(r,t)}<span>${d.name}</span>${flag}</button>`;
    }).join('');
    renderPics(roster);
    catalog.scrollTop=0;
    [...roster.children].forEach((b,i)=>b.onclick=()=>{
      detail(i);
      showDetail();
    });
    detail(idx);
    switchView(pathsVisible);
  }
  function route(d,type){
    const {paths,defs}=DATA.races[r],key=d.building?type:d.from;
    const items=[d.from?'招募于 '+routeLink(d.from):type==='base'?'初始主城':'由 '+routeLink('worker')+' 建造'];
    if(d.tier||defs[d.from]?.tier)items.push('需要'+DATA.upgrades[(d.tier||defs[d.from].tier)-2].name);
    if(d.requires.length)items.push('需有 '+d.requires.map(routeLink).join('、'));
    if(d.tech){
      const [school,n]=d.tech;
      items.push(`需先研究 <button class="route" data-path="${school}">${paths[school].levels[n-1].name}</button>`);
    }
    if(paths[key])items.push(`<button class="pathJump" data-path="${key}">${icon('lan')}${paths[key].name}路线</button>`);
    if(d.trains.length)items.push('<span>可招募</span> '+d.trains.map(t=>'<span>'+routeLink(t)+(defs[t].tech?'（三级主城 + 初阶）':defs[t].tier?'（三级主城）':'')+'</span>').join(' '));
    return items.map(t=>'<div>'+t+'</div>').join('');
  }
  // A separate E sheet keeps the three parts of the ultimate together and
  // avoids presenting the recruit's rank-one stats as the hero's current stats.
  function describe(race,type){
    const d=race.defs[type],path=race.paths[type],e=d.advanced;
    character.classList.toggle('longSkill',mode==='advanced'&&e.signature.desc.length>100);
    character.classList.toggle('pairedSkill',!!(e?.lamp||e?.flood||e?.watchfire||e?.zenith||e?.recoil||e?.wingcut||e?.paper||e?.lotus||e?.lava||e?.ram||e?.edict||e?.blade||e?.eclipse||e?.sidereal||e?.finale||e?.bulwark||e?.swoop||e?.breach||e?.pursuit||e?.wake||e?.thunder||e?.skyway||e?.plume||e?.convoy)&&(mode==='advanced'||mode==='skill'));
    const sheet=mode==='advanced',skill=mode==='skill';
    const cd=s=>`<small class="cooldown">${s.cd} 秒冷却</small>`;
    const heading=sheet?
      `<h3>${d.heroTitle}</h3>${e.tactic?'<button class="spellLink" data-field>阵法 · '+e.tactic.name+' ›</button>':''}<span class="gilt">${d.name}　·　4 级起按 I 晋升</span>`:
      `<h3>${d.name}</h3><span class="gilt">${cost(d)}</span>`;
    const numbers=`<p class="nums">${stats(d).split('　').map(t=>'<span>'+t+'</span>').join('')}</p>`;
    const trait=`<p><b>${d.style}　</b>${d.trait}</p>`;
    const summary=d.skill?
      `<p class="ability"><button class="spellLink" data-demo="1">Q · ${d.skill.name}　›</button> ${cd(d.skill)}<span class="qPreview">　${d.skill.song?'平时在身边，借歌后在前线治疗。':d.skill.stomp?'先踏雷，再用分群震开护卫。':d.skill.ember?'主目标留火引，侧飞延长横云。':d.skill.toll?'先让普通兵接敌，撞塔替他承受一击。':d.skill.starCut?'借减速或护体进场，让普通兵跟击合练。':d.skill.brace?'背靠普通地面远程战兵，开定阵推开近战兵。':d.skill.relay?'可借普通前排牵魂。点 Q 查看挂丝条件。':d.skill.pack?'敌军不足半血时自保，否则可呼伴跟进。':d.skill.desc}</span></p>
       <p class="ability"><button class="spellLink" data-demo="2">E · ${e.name}　${d.heroTitle}　›</button> ${cd(e)}</p>`:
      path?path.levels.map((level,n)=>`<p class="ability"><b>${n?'Ⅱ':'Ⅰ'} · ${level.name}</b>　${level.desc}</p>`).join(''):`<p class="usage">${race.plan}</p>`;
    const timing=e?.flood?`超 ${e.flood.limit} 格或阵亡中断。S 后按 E 放近身毒雨。`:e?.watchfire?e.timing:'';
    const text=sheet?
      `<p class="ability"><b>E · ${e.name}</b> ${cd(e)}　${e.baseDesc}${e.parts?'（'+Affinity.describe(e.parts)+'）':''}</p>
       <p class="ability"><b>${e.signature.name}${e.lamp?' · '+e.lamp.name:e.flood?' · '+e.flood.name:e.watchfire?' · '+e.watchfire.name:e.zenith?' · '+e.zenith.name:e.recoil?' · '+e.recoil.name:e.wingcut?' · '+e.wingcut.name:e.paper?' · '+e.paper.name:''}</b>　${e.signature.desc}${timing}</p>
       <p class="ability call"><b>号令${e.flood?' · 近身':''}</b>${e.callDesc}</p>`:skill?
      `${numbers}<p class="ability"><b>Q · ${d.skill.name}</b> ${cd(d.skill)}　${d.skill.desc}</p>
       ${d.skill.timing?'<p class="ability"><b>自动战技</b>　'+d.skill.timing+'</p>':''}${trait}`:
      `${numbers}
       <p class="ability"><b>${Affinity.label(d)}</b>　<small>${Affinity.hint(d)}　${Affinity.offense(d)}</small></p>
       ${trait}${summary}`;
    entry.innerHTML=`<div class="row">${heading}</div>${text}<div class="trainlink">${route(d,type)}</div>`;
    const field=entry.querySelector('[data-field]');
    if(field){
      const f=e.tactic;
      field.onclick=()=>{
        const show=field.getAttribute('aria-pressed')!=='true';
        field.setAttribute('aria-pressed',String(show));
        field.textContent=show?'‹ 绝技与号令':'阵法 · '+f.name+' ›';
        if(show){
          entry.querySelectorAll('.ability').forEach(p=>p.hidden=true);
          entry.querySelector('.trainlink').insertAdjacentHTML('beforebegin',
            '<p class="fieldRule"><b>E · '+e.name+' · '+f.name+'</b>　'+f.desc+' 位置固定，英雄阵亡则撤阵。战兵不含工人、建筑或野怪。</p>'+
            '<p class="fieldRule"><b>施放</b>　'+f.advice+'。</p><p class="fieldRule"><b>应对</b>　'+f.counter+'。</p>');
        }else{
          entry.querySelectorAll('.fieldRule').forEach(p=>p.remove());
          entry.querySelectorAll('.ability').forEach(p=>p.hidden=false);
        }
        entry.scrollTop=0;
      };
    }
    entry.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>$('exhibit').children[+b.dataset.demo].click());
    wireLinks(entry);
    entry.scrollTop=0;
  }
  function detail(i){
    impactAt=0;closeSpeech();
    idx=i;mode='';began=performance.now();
    const race=DATA.races[r],type=all[i],d=race.defs[type];
    hear.hidden=d.building;
    [...roster.children].forEach((b,j)=>{
      b.classList.toggle('active',i===j);
      b.setAttribute('aria-pressed',String(i===j));
    });
    describe(race,type);
    const names=d.building?[d.damage?'防御演示':'结构运行','建造全程','落成启动']:['普通攻击','战技 · Q','英雄技 · E'];
    $('exhibit').innerHTML=names.map((name,k)=>`<button class="${k?'':'active'}" aria-pressed="${k===0}">${name}</button>`).join('');
    [...$('exhibit').children].forEach((b,j)=>b.onclick=()=>{
      impactAt=0;closeSpeech();
      mode=(d.building?['','build','finish']:['','skill','advanced'])[j];
      describe(race,type);
      began=performance.now()-(d.building&&mode?0:1080);
      [...$('exhibit').children].forEach((v,k)=>{
        v.classList.toggle('active',k===j);
        v.setAttribute('aria-pressed',String(k===j));
      });
      if(mode&&d.skill){
        Sound.cast(d[mode].kind,r,j===2,{unit:type,preview:true});
        const sig=d[mode].signature;
        if(sig)Sound.effect('signature',{race:r,unit:type,action:sig.action,label:sig.name,preview:true});
      }else if(!mode&&d.attack){
        Sound.strike(d.attack,r,false,false,{unit:type,preview:true});
        impactAt=began+1360;
      }
    });
    draw(c,r,type,0,mode)
  }
  function animate(t){
    if($('shade').hidden||$('display')!==view){closeSpeech();return}
    // Only a manual replay should sound. The idle animation keeps looping.
    if(impactAt&&t>=impactAt){
      if(t-impactAt<180)Sound.effect('hit',{material:'重甲',race:r,preview:true});
      impactAt=0;
    }
    if(pathsVisible){
      // The simulation can keep running while the guide is open in LAN mode.
      if(techSnapshot!==mark())renderPaths()
    }else if(t-last>=32){draw(c,r,all[idx],Math.max(0,(t-began)/1000),mode);last=t}
    requestAnimationFrame(animate)
  }
  if(all.includes(initial?.type))idx=all.indexOf(initial.type);
  update();
  if(initial){
    if(initial.hero)$('exhibit').children[2].click();
    roster.children[idx].scrollIntoView?.({block:'nearest'});
    showDetail();
  }
  requestAnimationFrame(animate)
}
globalThis.Codex={open,draw};
})();
