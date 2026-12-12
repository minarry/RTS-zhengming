// Sample only the current view. Keep work rhythms out of the simulation and its RNG.
(() => {
'use strict';
const tool=['pick','chop','essence'], fragments=['wood','splinter','rill'];
const craft=['wheel','bellows','rill','paper'], accent=['wood','drum','jade','bow'];
// Keep the faction in the leading sound and put the workplace in the response.
const site={barracks:'mallet',roost:'rush',temple:'silk',relic:'bronze',forge:'wood',shrine:'essence'};
// A worker's tool reaches the end of its stroke at the crest of Art.drawUnit's work pose.
const stroke=(e,t)=>Math.floor(((t+e.id*.813)*9-Math.PI/2)/(2*Math.PI));
function create(){
  let last=-1,nodes=new Set();
  const history=new WeakMap(),until={},lastKind={};
  return ({sim,scene:s,team},emit)=>{
    const t=sim.time,dt=t-last;
    if(dt<=0)return;
    const candidates={},seen=new Set();
    function position(e){
      if(!e||(e.hp!=null&&e.hp<=0)||!sim.visible(team,e.x,e.y))return;
      const {x,y}=s.screen(e);
      if(x<0||x>=s.w||y<s.top||y>=s.h-s.bottom)return;
      const dx=(x-s.ox)/Math.max(1,s.ox),dy=(y-s.oy)/Math.max(1,s.oy-s.top);
      return {pan:.8*dx,gain:Math.min(1,s.z**.85)*Math.max(.14,1-.57*Math.hypot(dx,dy))};
    }
    // Nearby workers share a cadence even if dozens of them finish on one frame.
    function offer(key,e,at,kind,priority){
      if(!at||until[key]>t)return;
      const score=priority*at.gain*(t-lastKind[kind]<1.5?.62:1);
      if(!candidates[key]||candidates[key].score<score)candidates[key]={key,e,at,kind,score};
    }
    for(const e of s.visible){
      if(e.type==='node'&&position(e))seen.add(e.id);
      if(!(e.building||e.type==='worker'))continue;
      const at=position(e);
      if(!at)continue;
      const old=history.get(e),q=e.queue?.[0];
      const b=e.team===team&&e.order?.type==='build'?sim.get(e.order.target):null;
      const tracked=old?.t===last&&dt<=.32;
      history.set(e,{t,tracked,carry:e.carry,work:e.work,b,hp:b?.hp,built:b?.progress,job:q,pct:q?.progress});
      if(!tracked)continue; // Never replay work that happened out of view.
      if(e.building){
        // Only the progress bar is public. Never identify an opponent's queued project.
        if(e.progress===1&&q&&q.progress>0&&q.progress<1&&(q!==old.job||q.progress>old.pct)){
          const task=e.team===team?q.type:'';
          offer('mill',e,at,task==='upgrade'||task==='research'?task:'training',1);
        }
      }else if(old.carry>0&&!e.carry){
        // Only a successful delivery to the main hall or a depot clears the load.
        offer('cargo',e,at,'cargo',1.2);
      }else if(!e.moving&&e.team===team){
        const o=e.order;
        if(o.type==='gather'&&!e.carry&&e.work>old.work&&stroke(e,t)>stroke(e,last)){
          const node=sim.get(o.target);
          if(node?.type==='node')offer('swing',e,position(node),node.kind,.7);
        }else if(b&&b===old.b&&position(b)&&Math.hypot(e.x-b.x,e.y-b.y)<b.radius+1.1){
          if(b.progress<1&&b.progress>old.built&&stroke(e,t)>stroke(e,last))offer('build',e,at,'build',1.15);
          else if(old.built===1&&b.hp>old.hp&&e.work<old.work)offer('build',e,at,'repair',1.15);
        }
      }
    }
    // The pickup effect survives depletion of the resource. Require both ends in sight.
    for(const f of sim.effects){
      if(f.type!=='harvest'||f.age>=Math.min(dt,.16)-1e-6||!nodes.has(f.source))continue;
      const worker=sim.get(f.target),record=history.get(worker),at=position(f);
      if(!at||record?.t!==t||!record.tracked)continue;
      offer('load',worker,at,f.kind,1.4);
      // At an adjacent depot the whole trip can occur between two audio samples.
      if(!worker.carry)offer('cargo',worker,position(worker),'cargo',1.2);
    }
    last=t;nodes=seen;
    const best=Object.values(candidates).sort((a,b)=>b.score-a.score);
    let count=0;
    for(const {key,e,at,kind} of best){
      if(count===2)break;
      if(until[key]>t)continue;
      const delay=.115*count++,r=e.race,v=.93+.14*((e.id*31+sim.tick*7)%43)/43;
      const play=(name,rate,vol,len,d=0)=>emit(name,delay+d,v*rate,at.gain*vol,len,at.pan);
      if(key==='swing'||key==='load'){
        const full=key==='load',recent=t-lastKind[kind]<.23;
        // If the final swing just sounded, add its debris without a second impact.
        if(!recent)play(tool[kind],full?1.08:.89,full?.2:.145,.57);
        if(full){
          play(fragments[kind],.89,recent?.135:.1,.43,recent?0:.075);
          until.load=t+.76;
        }
        until.swing=t+1.03;
      }else if(key==='cargo'){
        play('cargo',[1,.84,1.17][e.kind],.17,.62);
        until.cargo=t+1.68;
      }else if(key==='build'){
        const repair=kind==='repair';
        play('mallet',repair?1.27:.96,.2,.47);
        play(repair?'wood':'mallet',repair?.83:.73,.09,.34,.124);
        until.build=t+(repair?.94:1.08);
      }else{
        const study=kind==='research',upgrade=kind==='upgrade';
        play(study?'paper':upgrade?'wheel':craft[r],upgrade?.72:1,.19,1.36);
        play(study?'jade':upgrade?'mallet':site[e.type]||accent[r],study?.8:.7,.098,.68,.18);
        until.mill=t+2.68*v;
      }
      lastKind[kind]=t;
    }
  };
}
globalThis.JZWork={create};
})();
