// The offline art viewer and the printable contact sheet share real map crops.
(() => {
  const maps=Terrain.scenarios();
  const views=[
    [21.95,22.05,'青川与朱栏木桥'],[14,22.7,'红枫与赤岩隘口'],
    [15.6,19.4,'垂柳、荷塘与游鱼'],[11.8,14.9,'桃林落英与湖湾'],
    [22,31.2,'层叠砂岩与金色山道'],[37.8,53,'紫藤、星辉与蓝色海湾']
  ];
  function field(c,i,t,zoom=1){
    const {width,height}=c.canvas,[u,v]=views[i],map=maps[i];
    const x=40*(u-v),y=21*(u+v),z=width*zoom/1060;
    const left=x-width/(2*z),top=y-height/(2*z),right=2*x-left,bottom=2*y-top;
    c.save();c.scale(z,z);c.translate(-left,-top);
    Terrain.draw(c,map,t,{left,top,right,bottom});
    for(const [id,n] of map.nodes.entries()){
      const X=(n.x-n.y)*40,Y=(n.x+n.y)*21;
      if(X<left-50||X>right+50||Y<top-20||Y>bottom+80)continue;
      c.save();c.translate(X,Y);
      Art.draw(c,{...n,id:id+1,capacity:n.amount,type:'node',team:-1},t);
      c.restore();
    }
    c.restore();
  }
  const deposits=['金矿','灵木','地脉'];
  function gathering(c,k,t){
    const {width,height}=c.canvas,f=t%3,stage=Math.floor(t/4)%3;
    const pct=[1,.48,.14][stage],col=Terrain.resourceColors[k];
    c.save();c.scale(width/320,height/150);
    const g=c.createRadialGradient(140,95,6,146,84,189);
    g.addColorStop(0,['#654629','#305336','#4d396b'][k]);g.addColorStop(1,'#051921');
    c.fillStyle=g;c.fillRect(0,0,320,150);
    c.lineCap='round';
    for(let j=0;j<24;j++){
      c.fillStyle=col+'59';
      c.fillRect((j*83+6*Math.cos(t+j))%320,144-(9*j+8*t)%146,1.3,1.4);
    }
    c.translate(127,113);c.scale(1.26,1.26);
    Art.draw(c,{id:k+1,type:'node',kind:k,amount:pct*100,capacity:100,team:-1},t);
    const x=48+24*Math.min(1,Math.max(0,f-1.68))*Math.min(1,(3-f)*2);
    c.save();c.translate(x,5);
    Art.draw(c,{id:9,team:0,race:0,type:'worker',kind:k,face:f>=1.8&&f<2.54?1:-1,
      order:{type:f<1.8?'gather':'move'},moving:f>=1.8,carry:f>=1.8&&f<2.54?1:0},t);
    c.restore();
    if(f>=1.28&&f<1.86)Art.harvest(c,{age:f-1.28,duration:.58,kind:k,target:9},x-14,5);
    c.restore();
    c.save();c.scale(width/320,height/150);
    c.fillStyle='#9dceb531';c.fillRect(35,139,250,3);
    c.fillStyle=col;c.fillRect(35,139,250*pct,3);
    c.restore();
  }
  globalThis.Scenery={maps,views,field,gathering,deposits};
})();
