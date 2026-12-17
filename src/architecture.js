// Building choreography. A part is a rigid group from the original vector drawing.
// Only its local pose changes over time. No frame numbers enter the sprite cache.
(() => {
  'use strict';
  const {at,mirror,oval,path,line,ink,sprite}=Art.brush;
  const {sin,cos,PI}=Math;
  const tiers={house:1,station:2,depot:2,barracks:2,tower:2,temple:3,roost:3,forge:4,shrine:4,relic:5,base:5};
  const duration=type=>.98+.25*tiers[type];
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const trim=['#ffc764','#ffc888','#dcfffb','#ffc4be'];
  const frame=['#95512e','#dca76b','#54d5c7','#994869'];
  const face=['#414967','#553444','#49849a','#483450'];
  // A complete cycle in the field guide and comparison page. The simulation
  // supplies its real progress and timestamp instead of this accelerated clock.
  function preview(type,time,mode){
    const span=duration(type),build=mode==='finish'?0:3.6+tiers[type]*.65;
    const period=build+span+1.6,age=time%period;
    return {period,progress:build?clamp(age/build):1,completedAt:time-age+build}
  }
  class Rig {
    constructor(e,t){
      this.e=e;this.tier=tiers[e.type];this.p=e.progress??1;
      this.elapsed=this.p===1&&e.completedAt!=null?t-e.completedAt:Infinity;
      this.phase=this.p<1?0:clamp(this.elapsed/duration(e.type));
      this.open=ease((this.phase-.02)/.63);
      this.strike=Math.max(0,1-Math.abs(t-(e.lastStrike??-10)-.09)/.23);
      // Accelerate through the first turn, coast back to a steady running speed.
      const spinup=ease((this.phase-.18)/.77)*(.4+this.tier*.42);
      const clock=this.p<1?this.p*2:e.completedAt!=null?2+this.elapsed+spinup:t;
      this.t=clock+(e.id||0)*.813;
      this.wave=this.open*sin(this.t*2.2);
      this.kick=this.phase===1?0:sin(PI*ease(this.phase));
      this.beat=Math.pow(Math.abs(cos(this.t*2.6)),10)*this.open;
      this.key='structure:'+e.race+':'+e.team+':'+e.type+':';
      this.index=0;
    }
    // Stagger independent drives within the start-up sequence.
    engage(start=0){return ease((this.phase-start)/.4)}
    // Dynamic parts (gears, cloth, water) have their own uncached draw callbacks.
    live(start,join,draw,pose){
      this.part(start,join,draw,pose,false)
    }
    // Side buildings arrive as intact modules on two different lifts.
    wings(start,draw){
      for(const side of [-1,1]){
        this.part(start+(side>0 ? .065 : 0),side<0?'west':'east',()=>draw(side),{sx:side});
      }
    }
    part(start,join,draw,pose,cache=true){
      const id=this.index++,size=Art.bounds[this.e.type];
      const f=clamp((this.p-start)/Math.min(1-start,.29-.022*this.tier));
      if(f<=0)return;
      const c=Art.brush.ctx,rest=1-ease(f);
      const [w,h,d]=size;
      const rise=rest*(18+this.tier*2);
      let {x=0,y=0,a=0,cx=0,cy=0,sx=1,sy=1}=pose||{};
      // The final latch runs along the building in assembly order.
      const latch=this.phase===1?0:sin(PI*ease((this.phase-start*.5)/.46));
      const seat=latch*(3+this.tier*start*1.55);
      const swing=id%2?-1:1;
      switch(join){
        case 'bed': y+=10*rest;break;
        case 'west':x-=rise+seat;break;
        case 'east':x+=rise+seat;break;
        case 'raise':y+=rise-seat*.57;break;
        case 'drop':y-=rise+seat;break;
        case 'hoist':y+=rise-seat;break;
        case 'swing':a+=swing*(rest*.88+seat*.026);break;
        case 'lock':a+=swing*(rest*1.7+seat*.057);y-=rise*.56;break;
        case 'grow':sx*=1-.72*rest;sy*=1-.94*rest;y-=seat;break;
        case 'fold':sx*=1-.62*rest+.01*seat;break;
        case 'fan':sy*=1-.94*rest+.012*seat;break;
        default:throw Error('Unknown structural joint '+join)
      }
      c.save();
      if(f<1)c.globalAlpha*=ease(f*2.7);
      c.translate(x+cx,y+cy);
      if(a)c.rotate(a);
      c.scale(sx,sy);c.translate(-cx,-cy);
      // A footing occupies only the bottom of the footprint. Leave overhead
      // for roofs and other moving parts in their own local coordinates.
      if(cache)sprite(this.key+id,w+11,join==='bed'?Math.ceil(h*.46):h+10,d+8,draw,2);
      else draw();
      c.restore()
    }
    // A moving work platform and temporary supports. Only p advances assembly,
    // so an unattended work site never finishes itself.
    scaffold(){
      const {e,p,tier}=this,r=e.race,[w,h,d]=Art.bounds[e.type];
      const up=ease(p/.34)*(1-ease((p-.69)/.3));
      const base=w*.81,front=d*.53,peak=-h*(.14+.81*p);
      const edge=trim[r],body=frame[r],c=Art.brush.ctx;
      c.save();c.globalAlpha*=1-ease((p-.68)/.27);
      // The first courses enter from opposite sides of the footprint.
      for(let side of [-1,1])at(side*base*.25*(1-ease(p*8)),0,side,1,()=>{
        line(ink,7,0,-front,base,0,0,front);
        line(face[r],4,0,-front,base,0,0,front);
        line(edge,1,0,-front-2,base,-2,0,front-2);
      });
      c.restore();
      if(up<=0)return;
      c.save();c.globalAlpha*=Math.min(1,up*2.4);
      mirror(side=>{
        const x=base*.93,y=peak*up;
        // Timber trestles, rib arches, levitating jade sections and paper frames.
        const post=(x1,y1,x2,y2,b=body)=>{
          line(ink,5.7,x1,y1,x2,y2);line(b,3.1,x1,y1,x2,y2)
        };
        if(r===0){
          post(x,6,x,y-8);post(x*.66,front,x*.66,y+1);
          for(let n=0;n<=tier;n++){
            const a=7+(y-7)*n/(tier+1),b=7+(y-7)*(n+1)/(tier+1);
            post(x,a,x*.66,b,edge);post(x*.66,a,x,b);
          }
        }else if(r===1){
          at(x,4,1,(10-y)/70,()=>{
            path('M-9 2Q8 -42 -8 -73Q19 -56 4 2Z','#f3d49e',ink,2);
            line('#ac633a',3,0,-34,9,-33);
          });
          for(let j=1;j<=tier;j++){
            const v=j/(tier+1);
            post(x+2,y*v,x*.77,y*v-5,edge)
          }
        }else if(r===2){
          for(let j=0;j<tier+2;j++)at(x,y*(j+.4)/(tier+2),1,1,()=>{
            path('M-8 1L0 -8L8 1L0 6Z',body,ink,1.4);
            line(edge,1.4,-6,0,0,-5,6,0)
          });
        }else{
          post(x,4,x,y-8);post(x,4,x*.63,y);post(x*.63,10,x,y);
          for(let j=1;j<=tier;j++)at(x,y*j/(tier+1),.87,.87,()=>{
            path('M-5 -8H5V7L0 5L-5 8Z','#ffdea4',ink,1.3);
            line('#aa2546',1.6,-3,-4,2,-4,-2,2,1,4)
          },.22*side);
        }
        const angle=p*PI*(4+tier)*2+side;
        const v=(1+cos(angle))*.5;
        const crane=tier>=4||tier===3&&side>0;
        const reach=crane?up*ease((p-.16)/.25):0;
        const railY=y-12*reach;
        const hook=x+3-reach*(x*.37*(1-v));
        post(x+6,railY,x*.51,railY+4,edge);
        if(crane){
          post(x,y+9,x*.53,railY+4);
          post(x,y+5,x,railY);
          if(tier===5)post(x+6,railY,x*.79,railY-7,edge);
          at(hook,railY+1,1,1,()=>{
            oval(0,0,6,6,face[r],ink,1.7);
            line(edge,1.6,0,-5,0,5);line(edge,1.6,-5,0,5,0);
          },v*PI*3);
        }
        const lift=railY+7-railY*v;
        line(ink,1.8,hook,railY+4,hook,lift);
        at(hook,lift,.88,.88,()=>{
          if(r===0)path('M-8 0L0 -5L8 0V8L0 12L-8 8Z',body,ink,1.8);
          if(r===1)path('M-7 0L4 -5L7 1L-3 14L-1 7Z','#ffe6bd',ink,1.8);
          if(r===2)path('M-7 0L0 -7L7 0L0 13Z',body,ink,1.8);
          if(r===3)path('M-7 -3H7V12L0 8L-7 12Z','#ffe8b9',ink,1.8);
          line(r===3?'#b52d49':edge,1.6,-6,0,0,4,6,0,0,4,0,10)
        },side*.1);
      });
      c.restore();
    }
    settle(){
      if(this.phase>=1||this.p<1)return;
      const {phase:u,tier:n,e}=this, [w,,d]=Art.bounds[e.type];
      const r=e.race,c=Art.brush.ctx;
      // Release locking pins at the foot of the completed building.
      c.save();c.globalAlpha*=sin(PI*u);
      for(let j=0;j<4+2*n;j++){
        const a=j*2*PI/(4+2*n);
        const v=ease((u-(j%3)*.08)/.8);
        const x=w*(.46+.52*v)*cos(a),y=d*(.48+.5*v)*sin(a)-sin(v*PI)*(6+3*n);
        at(x,y,1-v*.65,1-v*.65,()=>{
          if(!r)path('M-6 -2L5 -4L6 2L-4 3Z','#c58443',ink);
          if(r===1)path('M-4 5L3 -8L5 2Z','#fff4d1',ink);
          if(r===2)path('M0 -9L4 0L0 6L-4 0Z','#71f9ed','#fffadb');
          if(r===3){path('M-4 -8H4V7L-4 5Z','#ffe2ae',ink);line('#ce2751',1.8,-2,-4,2,-3,-1,3)}
        },a+v*4);
      }
      c.restore();
    }
  }
  Art.architecture={Rig,preview,duration,tiers};
})();
