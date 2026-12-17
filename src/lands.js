// The skirmish atlas. Every stroke, opening, camp and terrain bonus is
// mirrored under a half turn. Campaign maps keep their original coordinates.
(() => {
'use strict';
const WATER=1, GRASS=0, ROAD=5;
const herbs=[
  {name:'驿道',tip:'地面部队移速 +25%',color:'#53f5df',sign:'速'},
  {name:'泥沼',tip:'地面部队移速 −25%',color:'#d39354',sign:'缓'},
  {name:'望台',tip:'地面部队视野 +3 格',color:'#bda0ff',sign:'望'},
  {name:'营坪',tip:'战术建筑与分矿前哨施工速度 +50%，完工后视野 +2 格',color:'#ffd477',sign:'营'}
];
const veins=[
  {name:'琥珀金矿',tip:'每 14 金伴生 5 木',kind:1,amount:5},
  {name:'灵髓古木',tip:'每 14 木伴生 2 地脉',kind:2,amount:2},
  {name:'鎏金地脉',tip:'每 6 地脉伴生 6 金',kind:0,amount:6}
];
// Coordinates use the same axes as the tile grid. Spring, independent
// hunting ground, boss and optional star are separate from the ore guards.
const guides=[
  {name:'长风渡',w:80,season:3,theme:'三桥宽渡',intro:'中桥可两排并进，岸边营坪可接防。退潮后穿过浅滩，截击守桥部队的侧后。',
   names:['长风坛','白芦泉','碧汀泉'],plan:[24,15,20,27,39,34],event:'tide',
   sites:[[39,39,'连营桥','中桥宽 12 格。让盾兵先过桥，弩手在两岸轮换。'],[12,51,'柳湾','主城上方的小犀适合起手练级，清场后放前哨。'],[28,67,'落梅坡','另一处近矿有地脉，先带上远程兵。'],[15,14,'白芦滩','琥珀金矿能补木，渡口外侧可走驿道。'],[28,40,'望江台','在西岸看清桥上的布阵再选择进攻方向。']]},
  {name:'赤霞岭',w:80,season:1,theme:'双谷夹击',intro:'内谷泥沼拖慢冲锋。外谷营坪靠近富矿，站上山门外的望台可看见换线的援军。',
   names:['赤霞坛','丹桂泉','红叶泉'],plan:[25,13,15,26,36,36],event:'gate',
   sites:[[39,39,'红霞坪','中门两侧可展开长阵，泥沼会拖慢正面突击。'],[16,16,'枫谷','侧谷富木能同时提供地脉。'],[33,50,'照山台','台上可提前发现绕向主城的队伍。'],[12,51,'山脚营','先打幼犀，金木就在附近。'],[28,67,'赤土坡','地脉分矿可与外谷互相支援。']]},
  {name:'莲华洲',w:96,season:2,theme:'环湖夺星',intro:'岛心营坪支援四座陆桥。沿外环驿道绕到侧泉，留一队赶往星陨的莲岛。',
   names:['莲华坛','青莲泉','白莲泉'],plan:[47,21,32,16,51,51,19,12],event:'meteor',
   sites:[[47,47,'莲心洲','四桥相交，远射部队要防侧后。'],[13,13,'青莲岛','夺星后就近开采伴生金矿。'],[47,68,'南瓣堤','从南边绕入湖心，或在堤外截击增援。'],[18,46,'西岸滩','湖岸望台可以为桥上的破城机提供视野。'],[12,67,'垂柳湾','从近矿起手，再沿湖向外扩张。']]},
  {name:'卧龙原',w:96,season:0,theme:'草原机动',intro:'中路营坪夹着泥沼。走驿道抢侧泉，或从外围望台观察对方的第二支部队。',
   names:['卧龙坛','听松泉','落英泉'],plan:[30,18,22,27,44,44],event:'pulse',
   sites:[[47,47,'点将原','中央有足够空间拉开远程火力。'],[29,58,'奔马道','快速集结后可向两个方向出击。'],[37,48,'伏龙泽','减速地带适合远程边打边撤。'],[13,16,'西北仓','深处古木出产额外地脉。'],[28,83,'龙尾营','先清此处可提早攒出三级主城费用。']]},
  {name:'双龙汊',w:112,season:3,theme:'双河争滩',intro:'先在沙洲营坪站住脚，再沿洲上驿道转向。退潮后提防守河兵背后的渡口。',
   names:['双龙坛','云汊泉','烟浦泉'],plan:[28,20,19,34,55,50],event:'tide',
   sites:[[55,55,'沙洲腹地','守住中央可以阻截过河的援军。'],[39,55,'西江桥','双河之间不能直达敌方腹地，留意背后。'],[55,21,'上游矿场','窄洲上的伴生资源值得专门护送。'],[28,61,'江湾营','从这里能同时照看渡口和金矿。'],[13,16,'断帆滩','经北桥迂回远矿，避开中线消耗。']]},
  {name:'玄铁关',w:112,season:4,theme:'层关矿道',intro:'内关营坪可接应前排。守住外谷望台，山门一开就能察觉侧翼的援军。',
   names:['玄铁坛','鸣铁泉','熔金泉'],plan:[30,15,16,32,52,52],event:'gate',
   sites:[[55,55,'百炼坪','中路适合布置器械，两翼都有山口。'],[16,15,'远山坞','开采鎏金地脉能省下运金人手。'],[30,64,'南麓营','守住前哨可在换线时就近交货。'],[22,44,'铁壁台','高处向北侦察，掩护小队穿过外关。'],[43,82,'藏锋岭','外关富矿适合做第二道防线。']]},
  {name:'天镜群岛',w:128,season:5,theme:'六桥穿海',intro:'内岛营坪靠近富矿，外港营坪守星路。沿斜桥驿道换防，留心跨海突袭。',
   names:['天镜坛','天枢泉','摇光泉'],plan:[63,23,41,17,67,67,21,14],event:'meteor',
   sites:[[63,63,'天镜心','从岛心转线，注意来自斜桥的包抄。'],[14,14,'星港','从岸边登陆，争夺轮换星陨。'],[27,63,'西栈桥','桥头有望台，可提前发现敌方增援。'],[56,69,'望月滩','内岛高产矿靠近南部通道。'],[22,84,'潮生港','外围前哨可保护沿海增援。']]},
  {name:'万松泽',w:128,season:0,theme:'林海伏击',intro:'中路营坪连着林间湿地。外环营坪掩护侧泉，在林口望台侦察绕行的队伍。',
   names:['万松坛','鸣鹤泉','听涛泉'],plan:[39,22,21,36,60,60],event:'pulse',
   sites:[[63,63,'会师坪','中央视野开阔，分出一队看守侧路。'],[18,18,'古木谷','边角有伴生古木，离主战场很远。'],[37,82,'鹤鸣道','驿道直达后方，适合来回救援。'],[48,64,'黑水洼','经过泥沼的重兵容易被远射追击。'],[28,115,'新松岗','开局从南路近矿训练第一批老兵。']]}
];
for(const g of guides)g.sites=g.sites.map(([x,y,label,tip])=>({x,y,label,tip}));

function build(g,k){
  const w=g.w,n=w-1,c=w/2,h=n-12;
  const {map,put,fill,frame,grove,ridge,stroke,lane,bridge,camp,finish}=Frontiers.field(g.name,w,12,h,true);
  map.zones=[];
  const flip=p=>({...p,x:n-p.x,y:n-p.y});
  function zone(x,y,kind,r=4){
    const p={x,y,kind,r};
    map.zones.push(p,flip(p));
  }
  const ores=[];
  function mine(x,y,rich){
    ores.push({x,y,rich});
  }
  const shortcuts=[];
  function shortcut(x,y,x2,y2,gate=false){
    for(let j=y;j<=y2;j++)for(let i=x;i<=x2;i++){
      const t=map.tiles[j*w+i];
      if(gate ? (t===2||t===3) : t===1){
        const p={x:i,y:j};
        shortcuts.push(p,flip(p));
      }
    }
  }
  frame();
  // Broad access to both first expansions, then a continuous flanking road.
  const outer=Math.round(w*.18);
  lane(5.3,12,h,12,h-16,outer,c,outer,outer,c,outer);
  lane(5.3,12,h,28,h,c,h,h,h-4,h,c);
  lane(6.2,12,h,c-13,c+11,c,c);
  if(k===0||k===4){
    const double=k===4,bank=double?39:c;
    ridge(3.2,3,30,9,31,12,36);
    ridge(3.1,20,h-8,24,h-6);
    grove(7,c-9,9,c-6);grove(c-13,4,c-11,9);
    if(double){ridge(4,12,75,18,72,26,73);grove(4,48,11,52)}
    for(let y=0;y<w;y++){
      const center=bank-.5+2.1*Math.sin((y-(c-.5))*Math.PI/(c*.5));
      for(let x=bank-7;x<=bank+7;x++)if(Math.abs(x-center)<4.1)put(x,y,WATER);
    }
    const top=double?20:14;
    lane(4,outer,top,bank-10,top);
    lane(5,outer,c+7,bank-9,c);
    bridge(bank-8,bank+7,c-6,12);
    bridge(bank-8,bank+7,top-4,8);
    if(double){
      bridge(bank-8,bank+7,n-top-3,8);
      lane(4.8,c,top,c,c);
      lane(4.5,bank+9,top,c,top);
      shortcut(31,35,46,40);shortcut(31,71,46,76);
      zone(28,55,2);zone(24,79,0,5);zone(48,39,1);
      mine(55,21,1);mine(28,64,0);mine(13,16,2);mine(22,44,1);
    }else{
      shortcut(31,22,48,26);
      zone(28,40,2);zone(22,14,0);zone(28,25,1);zone(18,51,0);
      mine(15,14,0);mine(23,34,2);
    }
  }else if(k===1||k===5){
    const big=k===5;
    // A full diagonal rock spine, with three cut-throughs and two gates.
    ridge(4,0,0,c,c);
    if(big){
      ridge(3.7,1,51,17,57,24,68,43,85,56,93,66,111);
      ridge(3.6,24,38,35,43,41,54);
      grove(5,75,14,80);grove(24,104,32,105);
      lane(5.1,12,h,13,80,19,61,17,40,16,15,37,14,56,17);
      lane(5.4,12,h,46,94,64,92,80,93,94,94);
      lane(6,12,h,29,75,46,65,c,c);
      lane(4.7,16,41,30,64,44,82,71,93);
      zone(22,44,2);zone(36,77,0,5);zone(44,61,1);zone(16,68,0);
      mine(16,15,2);mine(30,64,0);mine(43,82,1);mine(14,46,0);
    }else{
      ridge(3.5,2,37,10,42,20,43);
      grove(4,21,11,23);grove(18,61,22,59);
      lane(5,12,h,14,45,16,17,36,15);
      lane(5,20,60,30,48,40,40);
      zone(33,50,2);zone(16,34,0);zone(33,43,1,3);
      mine(16,16,1);mine(21,38,0);
    }
    const side=big?17:15;
    lane(5.3,side-8,side+8,side+8,side-8);
    lane(6.7,c-11,c+11,c+11,c-11);
    const t=big?36:27;
    for(let y=t-9;y<=t+9;y++)for(let x=t-9;x<=t+9;x++){
      if(Math.abs(x+y-2*t)<=3)shortcut(x,y,x,y,true);
    }
  }else if(k===2||k===6){
    const big=k===6,r=big?24:14,R=big?35:24;
    for(let y=0;y<c;y++)for(let x=0;x<w;x++){
      const u=x-c+.5,v=y-c+.5,a=Math.atan2(v,u),d=Math.hypot(u,v);
      if(d>=r+Math.cos(6*a)*1.4&&d<=R+Math.sin(4*a)*2)put(x,y,WATER);
    }
    ridge(3,3,c-12,10,c-10);grove(6,h-24,10,h-19);
    fill(13,13,big?17:13,big?15:12,WATER);
    fill(13,13,big?11:8,big?10:7.5,GRASS);
    bridge(big?22:19,big?31:27,10,7);
    bridge(c-R-3,c-r+3,c-5,10);
    for(let y=c-R-3;y<=c-r+3;y++)for(let x=c-5;x<c+5;x++)put(x,y,4);
    if(big){
      stroke(4,4.8,[36,90,51,75]);
      ridge(4,10,97,16,93,23,94);grove(29,42,32,48);
      lane(5,12,h,23,85,28,64,24,38,32,24,50,19,64,22);
      zone(27,63,2);zone(19,81,0,5);zone(50,74,1);zone(41,23,0);
      mine(14,14,2);mine(56,69,0);mine(22,84,1);mine(41,20,0);mine(17,49,2);
    }else{
      lane(4.2,12,h,19,56,18,39,29,21,47,18);
      zone(18,46,2);zone(22,62,0);zone(43,54,1,3);zone(34,20,0);
      mine(13,13,0);mine(17,41,1);mine(34,15,2);
    }
  }else{
    const big=k===7;
    if(big){
      for(const [x,y,a,b] of [[8,49,9,8],[33,51,9,4],[46,65,8,5],[14,78,5,9],[42,93,10,5]])
        fill(x,y,a,b,WATER);
      for(const pts of [[3,30,14,30,23,35],[19,63,27,71,34,73],[2,89,14,93,24,98],
        [30,115,38,103,52,104],[28,9,44,12,55,9],[45,35,55,41,56,51],[26,43,34,32],[37,56,30,62]])
        stroke(3,4,pts);
      lane(5.1,12,h,23,92,37,82,56,69,c,c);
      lane(4.5,12,h,12,95,22,75,20,51,16,18,40,22,c,17);
      lane(4.7,16,43,32,48,46,64,57,65,67,69,80,79);
      lane(4.5,19,85,35,85,52,97,82,103);
      zone(37,82,0,6);zone(48,64,1,5);zone(22,51,2,5);zone(45,25,0,5);zone(19,89,1);
      mine(18,18,1);mine(22,55,2);mine(35,89,0);mine(47,29,1);mine(47,74,2);
    }else{
      for(const pts of [[7,36,15,37],[29,31,39,36],[19,61,15,55],[30,72,40,73],[24,8,32,10]])
        grove(...pts);
      fill(29,44,5.5,4,WATER);fill(19,21,7,3,WATER);fill(5,62,6,6,WATER);
      lane(6,12,h,29,58,46,51,c,c);
      lane(5,14,70,14,37,14,16,32,17,48,16);
      zone(29,58,0,5);zone(37,48,1,5);zone(21,38,2);zone(34,17,0);
      mine(13,16,1);mine(22,45,2);mine(34,66,0);
    }
  }
  // Each pair offers a choice between protecting a main approach and
  // holding a different lane. Keep all camps off event tiles and mine guards.
  const [line,wing,detour]=[
    [[33,48],[30,17],[27,53,0]], // ferry approach and north crossing
    [[41,50],[18,21],[25,35,2]], // inner pass or outer gold
    [[39,41],[38,74],[26,30,0]], // island bridge and south spring
    [[43,55],[27,24],[51,68,2]], // bypass the bog or escort a spring
    [[49,57],[29,27],[54,73,0]], // middle shoal and upper ford
    [[52,61],[27,21],[47,37,2]], // central gate and remote pass
    [[54,62],[55,23],[32,84,0]], // island mine and star route
    [[55,70],[32,26],[35,56,2]]  // forest basin and outside ring
  ][k];
  zone(...line,3,3);
  zone(...wing,3,3);
  zone(...detour);
  for(const {x,y,rich} of ores){
    const start=map.nodes.length;
    camp(x,y,2350,1650,850);
    for(const o of map.nodes.slice(start))if(o.kind===rich)o.rich=true;
  }
  finish();
  // The centre and side objectives are on permanent land. Leave enough
  // space between a hunting ground and the nearest worker's approach.
  const occupied=new Set(map.nodes.map(p=>p.y*w+p.x));
  const safe=p=>[GRASS,ROAD,4].includes(map.tiles[p.y*w+p.x])&&!occupied.has(p.y*w+p.x);
  const spots=[];
  function pick(x,y,paired=false){
    let best,cost=Infinity;
    for(let j=y-10;j<=y+10;j++)for(let i=x-10;i<=x+10;i++){
      const p={x:i,y:j},d=(x-i)**2+(y-j)**2;
      if(d>=cost||!safe(p)||map.nodes.some(q=>distance(p,q)<3)||
         spots.some(q=>distance(p,q)<4)|| (paired&&distance(p,flip(p))<5))continue;
      best=p;cost=d;
    }
    if(!best)throw Error(g.name+' 缺少据点');
    spots.push(best);
    if(paired)spots.push(flip(best));
    return best;
  }
  const [sx,sy,ax,ay,bx,by,fx,fy]=g.plan;
  const centre=pick(c-1,c-1),boss=pick(bx,by),spring=pick(sx,sy,true),hunt=pick(ax,ay,true);
  const star=fx&&pick(fx,fy,true);
  const layout={event:g.event,sites:[{...centre,kind:'altar',name:g.names[0]},
    {...spring,kind:'spring',name:g.names[1]},{...flip(spring),kind:'spring',name:g.names[2]}],
    camps:[{...hunt,kind:0},{...flip(hunt),kind:0}],boss:{...boss,kind:2},
    falls:star?[star,flip(star)]:[],passages:shortcuts.filter(p=>[1,2,3].includes(map.tiles[p.y*w+p.x]))};
  return {map,layout};
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
let catalog;
function records(){return catalog??=guides.map(build)}
const copy=v=>JSON.parse(JSON.stringify(v));
const maps=()=>records().map(r=>copy(r.map));
const layout=i=>copy(records()[i].layout);

// Guard ore fields as a group, never the opening economy. Keep the same
// public coordinates in both rulesets. No live visibility is stored here.
function hunts(map){
  // Saved maps and chapters created before the new atlas have no zone layer.
  if(map.w<80||!map.zones)return [];
  const w=map.w,idx=p=>p.y*w+p.x;
  const valid=p=>p.x>=0&&p.y>=0&&p.x<w&&p.y<w;
  const used=new Set(map.nodes.map(idx));
  const safe=p=>valid(p)&&!used.has(idx(p))&&[0,5].includes(map.tiles[idx(p)]);
  const fields=[],left=new Map(map.nodes.filter(p=>map.spawns.every(s=>distance(s,p)>=10)).map(p=>[idx(p),p]));
  for(const a of left.values()){
    const ore=[];
    // A bounded search keeps even imported, densely painted maps cheap.
    for(let y=a.y-4;y<=a.y+4;y++)for(let x=a.x-4;x<=a.x+4;x++){
      if(!valid({x,y}))continue;
      const id=y*w+x;
      if(left.has(id)){ore.push(left.get(id));left.delete(id)}
    }
    const round=a.y<w/2?Math.floor:Math.ceil;
    const centre={x:round(ore.reduce((s,p)=>s+p.x,0)/ore.length),
      y:round(ore.reduce((s,p)=>s+p.y,0)/ore.length)};
    const first=distance(centre,map.spawns[0])<distance(centre,map.spawns[1]);
    const sign=a.y<w/2?-1:1;
    const near=Math.min(...map.spawns.map(s=>distance(centre,s)))<23;
    const tier=near?(Math.abs(centre.x-map.spawns[first?0:1].x)<8?0:1):ore.some(p=>p.rich&&p.kind===2)?3:2;
    const guards=[];
    for(const [i,kind] of [[0],[0,0],[0,0],[1,0]][tier].entries()){
      let best,score=Infinity;
      for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
        const p={x:centre.x+sign*dx,y:centre.y+sign*dy};
        if(!safe(p)||map.spawns.some(s=>distance(p,s)<10)||guards.some(t=>distance(t,p)<1.8))continue;
        const d=(dx-(i?-1:1))**2+(dy-(i?1:-1))**2;
        if(d<score){best=p;score=d}
      }
      if(best){used.add(idx(best));guards.push({...best,kind})}
    }
    if(guards.length)fields.push({...centre,tier,guards,ore});
    if(fields.length===48)break;
  }
  return fields;
}
const grades=[
  {name:'幼犀',hp:150,damage:8,period:1.55,xp:55,assist:25},
  {name:'巡矿犀',hp:165,damage:10,period:1.55,xp:55,assist:25},
  {name:'石甲犀',hp:315,damage:17,period:1.45,xp:70,assist:25},
  {name:'守脉鸾',hp:415,damage:21,period:1.45,xp:90,assist:30}
];
function zoneAt(m,p){return m.zones?.find(z=>(z.x-p.x)**2+(z.y-p.y)**2<=z.r*z.r)}
globalThis.Lands={zoneAt,guides,maps,layout,hunts,grades,herbs,veins};
})();
