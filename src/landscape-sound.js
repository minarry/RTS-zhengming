// The battlefield is sampled around the camera, independently of unit sounds.
// No random draws, caches or timers are shared with the simulation.
(() => {
'use strict';
// Wind, distant foliage, high wind and bird register. Follow Terrain.seasonOf
// for the campaign and workshop as well as the eight skirmish landscapes.
const climates=[
  [8,2,0,1.14], [6,3,2,.98], [5,2,0,1.08], [7,1,0,.86],
  [7,0,4,.78], [9,0,1,.73], [9,1,0,.82], [5,5,0,1.03]
];
function create(){
  let climate,shoals,seed,next,sea;
  const roll=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  return ({scene:s,sim,team},bed,emit)=>{
    const {map:m,war,time}=sim;
    if(!climate){
      const season=Terrain.seasonOf(m);
      sea=season===5;
      climate=climates[season===3&&m.w===112?6:season===0&&m.w===128?7:season];
      seed=m.w*617+season*773;
      next=time+3+roll()*4;
      // A tidal ford is drawn with bridge tiles only while the water is low.
      shoals=new Set(war?.layout?.event==='tide'?war.layout.passages.map(p=>p.x+p.y*m.w):[]);
    }
    const [wind,foliage,high,bird]=climate;
    const {ox,oy,z}=s,{x,y}=s.world({x:ox,y:oy});
    const dx=40*z/ox,dy=21*z/(oy-s.top);
    const radius=Math.min(10,9/Math.sqrt(z)),r2=radius*radius;
    const weight=[0,0,0,0,0],side=[0,0,0,0,0];
    let total=0,known=0;
    // Integrate a soft aperture over the actual isometric ground. The size
    // stays bounded even with the largest atlas and the widest camera zoom.
    for(let j=Math.max(0,Math.ceil(y-radius));j<=Math.min(m.h-1,y+radius);j++){
      for(let i=Math.max(0,Math.ceil(x-radius));i<=Math.min(m.w-1,x+radius);i++){
        const a=i-x,b=j-y,p=(a-b)*dx,q=(a+b)*dy;
        const d=Math.max((a*a+b*b)/r2,p*p,q*q);
        if(d>=1)continue;
        const t=(1-d)**2;
        total+=t;
        if(sim.fog&&!sim.explored(team,i,j))continue;
        known+=t;
        const index=i+j*m.w,kind=m.tiles[index];
        if(kind<1||kind>4)continue;
        // Shallows keep a trickle, but never sound like timber.
        const ford=kind===4&&shoals.has(index);
        const k=ford?1:kind,v=ford?.06*t:t;
        weight[k]+=v;side[k]+=p*v;
      }
    }
    const pan=k=>side[k]/(weight[k]||1);
    const share=k=>Math.min(1,weight[k]*1.9/(total||1));
    const near=Math.min(1,.48+.52*z),clear=known/(total||1);
    const surveyed=!sim.fog||sim.explored(team,Math.round(x),Math.round(y));
    const marsh=surveyed&&m.zones?.some(a=>a.kind===1&&(a.x-x)**2+(a.y-y)**2<a.r*a.r);
    const water=share(1),ridge=share(2),trees=share(3),bridge=share(4);
    const air=.01*wind*(1-.43*trees-.21*ridge);
    const flow=Math.min(.155,.15*water+.055*bridge+(marsh?.032:0));
    const leaves=Math.min(.15,.01*foliage*clear+.124*trees);
    const gorge=Math.min(.15,.01*high*clear+.126*ridge);
    const gain=near*Math.min(1,.275/(air+flow+leaves+gorge));
    bed('wind',air*gain);
    bed('water',flow*gain,(pan(1)*water+pan(4)*bridge*.36)/(water+bridge*.36||1));
    bed('leaves',leaves*gain,pan(3));
    bed('gorge',gorge*gain,pan(2));

    // One sparse call at a time. Never replay missed calls after a pause.
    if(time<next)return;
    next=time+7+roll()*9;
    if(z<.41||clear<.35||!surveyed)return;
    const chance=roll(),rate=.9+roll()*.2;
    const call=(name,pitch,vol,duration,p)=>emit(name,0,pitch*rate,vol*near,duration,p);
    if(war?.active&&['pulse','meteor'].includes(war.layout.event)){
      for(const p of war.sites){
        if(war.layout.event==='meteor'&&p.kind!=='star')continue;
        const a=p.x-x,b=p.y-y;
        if(a*a+b*b<27&&Math.abs((a-b)*dx)<1&&Math.abs((a+b)*dy)<1&&
           (!sim.fog||sim.explored(team,p.x,p.y))){
          return call(p.kind==='spring'?'rill':'jade',p.kind==='star'?1.5:.75,.064,1.4,(a-b)*dx);
        }
      }
    }
    if(bridge>.27&&chance<.66)return call('creak',.88,.095,1.1,pan(4));
    if(sea&&water>.4&&chance<.7)return call('rush',.48,.092,1.55,pan(1));
    if(water>.28&&chance<.7)return call('drop',1.09,.107,.85,pan(1));
    if(ridge>.35&&chance<.5)return call('drop',.69,.075,1.25,pan(2));
    if(marsh||chance<.28)return call('cricket',1,.063,1.35,trees?pan(3):roll()-.5);
    call('bird',bird,.085,1.45,trees?pan(3):roll()-.5);
  };
}
globalThis.JZLandscape={create};
})();
