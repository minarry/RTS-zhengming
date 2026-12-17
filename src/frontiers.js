(() => {
  'use strict';
  const GRASS=0,WATER=1,ROCK=2,WOOD=3,BRIDGE=4,ROAD=5;
  const site=(x,y,label,tip)=>({x,y,label,tip});
  const guides=[
    {theme:'三桥争渡夺金',intro:'中桥直通两岸的金滩，沿上下游的小桥可以绕过桥头守军。',sites:[
      site(31,31,'奔雷桥','中游最宽的木桥。步兵先占桥头，远程部队再过河。'),
      site(20,32,'金沙滩','金矿靠近中路，仓场往西摆可避开对岸火力。'),
      site(31,14,'芦雁渡','北侧窄桥通向红方主城侧面，适合轻骑袭扰。'),
      site(32,49,'归帆渡','南侧窄桥离青方分矿近，丢掉桥头后要留意后路。'),
      site(17,12,'白鹭洲','背靠水湾的远矿，向东可以支援芦雁渡。')
    ]},
    {theme:'险关分兵绕后',intro:'山脊之间有两条横贯战场的谷道，正面受阻时可以转进侧翼富矿。',sites:[
      site(40,39,'一线天','中央山门最窄，别把整队部队堵在坡口。'),
      site(31,40,'烽火坪','守在险关西侧，给中路补给并监视北侧谷道。'),
      site(16,16,'松风口','绕过中门的北线，后方有整片富矿可供补给。'),
      site(11,11,'卧龙藏','山坳藏金，路口宽阔，宜先清掉伏兵再建仓场。'),
      site(63,63,'落霞口','南线宽谷直通山后，分兵可以封锁车队。'),
      site(23,36,'鸣泉谷','向西接北矿，向东接中央关口，是转线的好地方。')
    ]},
    {theme:'四海环岛争锋',intro:'沿海堤转线，或经四道陆桥抢占星心岛。飞行部队能直接越过湖面。',sites:[
      site(48,47,'星心台','四路相接。控制这里便能迅速转向任何一座桥头。'),
      site(39,50,'坠星坑','星心岛西侧的富矿，隔水难援，先占桥再采矿。'),
      site(25,48,'参商桥','西侧长桥尽头有大片平地，可作为登岛集结点。'),
      site(48,69,'南辰堤','南北土堤比木桥宽，适合成队重兵通过。'),
      site(9,11,'天璇屿','外海孤岛储量丰厚，可经东桥进入，要防备空中突袭。'),
      site(86,84,'天枢屿','南线绕行可占据此岛，守住西侧岛桥就能把住陆路入口。')
    ]}
  ];

  // All strokes and deposits are rotated by half a turn, including odd
  // brush footprints, so the two players have identical terrain costs.
  function field(name,w,hx,hy,split=false){
    const n=w-1,tiles=Array(w*w).fill(GRASS),nodes=[];
    const spawns=[{x:hx,y:hy},{x:n-hx,y:n-hy}];
    const map={name,w,h:w,tiles,spawns,nodes};
    function put(x,y,v){
      if(x<0||x>=w||y<0||y>=w)return;
      const i=x+w*y;
      if(v===GRASS&&(tiles[i]===ROAD||tiles[i]===BRIDGE))return;
      tiles[i]=tiles[tiles.length-i-1]=v;
    }
    function fill(cx,cy,rx,ry,v){
      for(let y=Math.ceil(cy-ry);y<=cy+ry;y++)
        for(let x=Math.ceil(cx-rx);x<=cx+rx;x++)
          if(((x-cx)/rx)**2+((y-cy)/ry)**2<=1)put(x,y,v);
    }
    function stroke(v,r,pts){
      for(let i=2;i<pts.length;i+=2){
        const x=pts[i-2],y=pts[i-1],dx=pts[i]-x,dy=pts[i+1]-y;
        const count=Math.ceil(2*Math.hypot(dx,dy));
        for(let k=0;k<=count;k++)fill(x+dx*k/count,y+dy*k/count,r,r,v);
      }
    }
    // Trails have grass verges for deployment, outside the visible road.
    const lane=(r,...pts)=>{stroke(GRASS,r,pts);stroke(ROAD,1.15,pts)};
    const grove=(...pts)=>stroke(WOOD,2.45,pts);
    const ridge=(r,...pts)=>{stroke(WOOD,r+.86,pts);stroke(ROCK,r,pts)};
    function frame(){
      for(let j=0;j<w;j++){
        const a=2.7+1.1*Math.sin(j*.23)+.65*Math.sin(j*.53);
        const b=2.55+.95*Math.sin(j*.56)+.76*Math.cos(j*.15);
        for(let i=0;i<a;i++)put(j,i,i<a-1&&j%21<14?ROCK:WOOD);
        for(let i=0;i<b;i++)put(i,j,i<b-1&&j%23<13?ROCK:WOOD);
      }
    }
    function bridge(x1,x2,y,rows){
      for(let j=y;j<y+rows;j++)
        for(let i=x1;i<=x2;i++)put(i,j,BRIDGE);
    }
    function deposit(x,y,kind,amount){
      put(x,y,GRASS);
      nodes.push({x,y,kind,amount},{x:n-x,y:n-y,kind,amount});
    }
    // Close land pockets behind cliffs. Treat resources as obstacles, just
    // as a worker does. Roads in the open remain available for building.
    function seal(){
      const open=Uint8Array.from(tiles,v=>v===GRASS||v===ROAD||v===BRIDGE);
      for(const o of nodes)open[o.x+w*o.y]=0;
      const q=[hx+w*hy];
      open[q[0]]=0;
      for(const i of q){
        const x=i%w;
        for(const j of [i-w,i+w,x?i-1:-1,x<n?i+1:-1]){
          if(open[j]){open[j]=0;q.push(j)}
        }
      }
      for(let i=0;i<w*w/2;i++)if(open[i])put(i%w,Math.floor(i/w),WOOD);
    }
    function camp(x,y,metal,timber,essence){
      for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
        if(i*i+j*j<=19&&tiles[x+i+(y+j)*w]!==WATER)put(x+i,y+j,GRASS);
      }
      // Split along the edge, leaving the centre open. Round one pile
      // to full loads so only the last pile can lose a fractional bonus.
      function seam(kind,total,dx,dy,sx,sy){
        if(!total)return;
        const load=kind===2?6:14;
        const extra=split?Math.floor(total/(2*load))*load:0;
        deposit(x+dx,y+dy,kind,total-extra);
        if(extra)deposit(x+sx,y+sy,kind,extra);
      }
      seam(0,metal,-2,-1,0,-2);
      seam(1,timber,-2,2,1,2);
      seam(2,essence,1,-2,2,0);
    }
    function finish(){
      // Preserve build space for the capital, its initial camp, and both
      // late-game schools. The east and north approaches stay unobstructed.
      fill(hx,hy,8.95,8.95,GRASS);
      fill(hx,hy,2.25,2.25,ROAD);
      const home=split?
        [[-3,3,0,1100],[-5,4,0,1050],[-6,2,0,950],[0,5,1,900],[-2,6,1,850],[1,7,1,750],[4,4,2,352],[6,3,2,348]]:
        [[-3,3,0,1700],[-5,4,0,1400],[0,5,1,1400],[-2,6,1,1100],[4,4,2,700]];
      for(const [dx,dy,k,amount] of home)
        deposit(hx+dx,hy+dy,k,amount);
      camp(hx,hy-16,1800,1400,0);
      camp(hx+16,hy,1500,0,700);
      seal();
      return map;
    }
    return {map,put,fill,grove,ridge,stroke,lane,frame,bridge,camp,finish};
  }

  function river(){
    const {put,fill,grove,ridge,lane,frame,bridge,camp,finish}=field('九曲川',64,11,52);
    frame();
    ridge(2.9,3,6,9,6,11,8);
    ridge(2.5,3,20,7,24,9,24);
    ridge(2.7,16,20,20,22,21,24);
    ridge(2.15,17,44,20,46);
    grove(3,30,6,32);grove(4,42,4,46);grove(13,27,14,30);
    grove(21,16,25,18);grove(16,4,21,5);grove(19,59,22,58,24,61);
    grove(6,13,8,14);grove(4,56,5,59);
    fill(2,17,6.3,5,WATER);fill(6,18,5.4,2.3,WATER);
    fill(4,37,3.9,5,WATER);fill(21,54,2.8,2,WATER);
    lane(2.8,11,52,14,42,11,36,10,29,13,21,13,15,17,12,24,12,27,14,31,14);
    lane(3.25,11,52,16,41,21,36,26,32,32,31);
    lane(2.65,11,52,17,52,24,50,27,49,32,49);
    lane(2.2,12,36,18,36,24,33);
    // A long S-curve with no ford connecting the three crossings.
    for(let y=0;y<32;y++){
      const axis=31.5-3.7*Math.sin((y-31.5)*Math.PI/17.5);
      const radius=2.38+.46*Math.cos(y*.71)+.55*Math.sin(y*.32);
      for(let x=18;x<=45;x++)if(Math.abs(x-axis)<radius)put(x,y,WATER);
    }
    bridge(27,36,29,3);bridge(27,34,13,3);
    camp(20,32,2450,0,1100);
    camp(17,12,2200,1700,650);
    return finish();
  }

  function pass(){
    const {fill,grove,ridge,lane,frame,camp,finish}=field('千嶂关',80,12,67);
    frame();
    // The broken diagonal ridges form three lanes. The parallel valleys
    // behind the front line allow a defending army to change lanes.
    ridge(4.75,2,3,8,7,12,13,20,20,26,23,30,31,36,33,40,40);
    ridge(3.55,1,23,8,27,14,35,22,47,31,52,39,62,47,66,53,78);
    ridge(2.8,5,44,9,43,14,45);
    ridge(2.8,18,63,21,59,25,60);
    ridge(2.2,33,73,39,78);
    grove(3,13,5,17,8,19);grove(32,60,35,60);grove(24,75,28,74);
    grove(4,55,6,58);grove(7,74,5,75);grove(21,54,23,53);
    grove(16,28,20,30);grove(29,36,34,36);grove(30,13,34,11);
    fill(4,36,6.9,5,WATER);fill(6,39,5.7,4,WATER);
    fill(36,68,4.7,3.5,WATER);fill(35,72,3.2,3.2,WATER);
    fill(21,41,4.75,3.2,WATER);
    lane(3.2,12,67,12,52,17,48,16,39,12,34,13,25,16,17,18,13,26,12,41,13);
    lane(3.55,12,67,24,68,32,66,40,64,45,66,53,66,63,63,66,54,67,41);
    lane(3.65,12,67,18,58,28,53,34,46,37,42,40,39);
    lane(2.65,13,25,21,33,27,36,31,41,36,44,45,55,53,61,62,65);
    lane(2.25,17,48,23,53,30,55,39,64);
    // Split rock teeth narrow only the central stretch of the main road.
    ridge(2.1,31,31,37,37);
    lane(2.03,36,43,43,36);
    camp(31,40,1500,0,1050);
    camp(23,36,1850,1650,450);
    camp(11,11,3400,2100,1000);
    return finish();
  }

  function sea(){
    const {put,fill,grove,ridge,lane,frame,camp,bridge,finish}=field('星落海',96,12,83);
    frame();
    ridge(3.25,3,24,9,22,15,24);ridge(2.5,28,4,35,5,40,4);
    ridge(2.35,4,32,7,36,10,36);ridge(2.7,6,52,9,57,10,60);
    ridge(2.7,20,63,25,69,30,70);ridge(3.5,33,89,36,85,43,87);
    ridge(2.9,19,34,21,31);ridge(2.4,18,75,21,73);
    grove(4,71,7,75);grove(49,7,50,11);grove(36,81,39,79);
    grove(35,14,42,16);grove(18,55,20,57);grove(22,89,26,90);
    grove(13,91,9,94);grove(6,44,3,47);grove(21,22,26,28);
    // A patrol ring and two radial tracks connect the landing beaches.
    lane(3.55,12,83,14,68,14,60,12,50,16,40,15,31,24,21,33,19,42,15,48,14);
    lane(3.4,12,83,25,82,31,78,42,81,49,81,57,80,66,76,76,65,81,53,80,46);
    lane(3.1,12,83,20,78,28,74,33,70);
    lane(2.8,7,13,23,13,27,17,32,20);
    lane(2.6,12,50,19,48,30,48,38,48);
    lane(3.15,48,83,47,75,48,63,47,50);
    // Shattered rim of the meteor crater. Land beyond the annulus forms
    // a continuous outer route, while two satellite islands have one bridge.
    for(let y=0;y<48;y++)for(let x=0;x<96;x++){
      const dx=x-47.5,dy=y-47.5,a=Math.atan2(dy,dx);
      const r=Math.hypot(dx,dy);
      const inner=16+1.2*Math.sin(6*a)+1.05*Math.cos(4*a);
      const outer=26.8+1.5*Math.sin(8*a)+1.7*Math.cos(6*a);
      if(r>=inner&&r<=outer)put(x,y,WATER);
      else if(r<inner)put(x,y,GRASS);
    }
    fill(8,10,14,12,WATER);fill(9,10,8.6,7.2,GRASS);
    bridge(16,23,11,4);
    lane(3.05,48,75,47,67,49,59,47,48);
    lane(2.5,31,48,41,48,47,47);
    bridge(18,32,46,4);
    ridge(1.52,41,41,43,39);ridge(1.6,37,56,40,58);
    grove(52,37,54,39);
    lane(2.2,36,48,39,41,47,37,55,40,59,48);
    lane(2.3,47,48,49,54,48,61);
    camp(9,11,3600,2300,1500);
    camp(39,50,2650,0,1300);
    camp(16,42,1850,1700,500);
    camp(33,20,2250,1350,720);
    return finish();
  }
  globalThis.Frontiers={field,maps:()=>[river(),pass(),sea()],guides};
})();
