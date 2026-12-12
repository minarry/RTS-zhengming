// Procedural mono textures. Each sound has its own seed, independent of the
// match RNG, camera path, and the order in which other samples were cached.
(() => {
'use strict';
const tau=Math.PI*2;
const beds={
  // loop length, lower and upper corners, brightness, speed of gusts
  wind:[7.43,89,400,.05,.32],water:[5.77,225,1830,.36,.95],
  leaves:[6.31,930,4420,.25,.63],gorge:[8.13,57,234,.025,.21]
};
function make(ctx,name){
  let seed=31;
  for(const c of name)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1;
  if(beds[name]){
    const [length,low,high,bright,speed]=beds[name],hz=16000;
    const n=Math.round(hz*length),over=2048;
    const b=ctx.createBuffer(1,n,hz),a=b.getChannelData(0);
    const f=1-Math.exp(-tau*high/hz),k=1-Math.exp(-tau*low/hz);
    let slow=0,fast=0,edge=0,flutter=0,gust=0,target=0,energy=0;
    // Warm up the filter and overlap the seam with a constant-power crossfade.
    for(let i=-512;i<n+over;i++){
      const white=noise();
      fast+=f*(white-fast);slow+=k*(fast-slow);
      edge+=.36*(white-edge);
      flutter+=.003*(noise()-flutter);
      if(!(i%1400))target=noise();
      gust+=(target-gust)*speed*.0014;
      const rush=Math.max(.22,1+gust*.85+flutter*(name==='leaves'?4.4:1.1));
      const s=(fast-slow+(white-edge)*bright)*rush;
      if(i<0)continue;
      if(i<over)a[i]=s*Math.sin(i*tau/(4*over));
      else if(i<n)a[i]=s;
      else a[i-n]+=s*Math.cos((i-n)*tau/(4*over));
    }
    for(let i=0;i<n;i++)energy+=a[i]*a[i];
    const norm=.19/Math.sqrt(energy/n);
    for(let i=0;i<n;i++)a[i]=Math.max(-.96,Math.min(.96,a[i]*norm));
    return b;
  }
  const hz=24000;
  const duration={bird:.62,cricket:.81,drop:.31,creak:.87,pick:.46,chop:.39,
    essence:.78,cargo:.54,mallet:.39,wheel:1.08,bellows:1.32}[name];
  if(!duration)return;
  const b=ctx.createBuffer(1,Math.round(duration*hz),hz),a=b.getChannelData(0);
  // Damped wood and metal modes, swept pitches, and filtered debris.
  function note(start,f,end,vol,decay,attack=.002,wobble=0){
    let phase=0;
    const stop=Math.min(a.length,(start+8*decay)*hz);
    for(let i=Math.ceil(start*hz);i<stop;i++){
      const t=(i/hz-start),u=Math.min(1,t/(decay*1.6));
      phase+=tau*(f+(end-f)*u+(wobble?wobble*Math.sin(t*43):0))/hz;
      a[i]+=Math.sin(phase)*vol*Math.min(1,t/attack)*Math.exp(-t/decay);
    }
  }
  function rub(start,cut,vol,decay,attack=.001){
    const k=1-Math.exp(-tau*cut/hz);
    let lo=0,bass=0;
    const stop=Math.min(a.length,(start+8*decay)*hz);
    for(let i=Math.ceil(start*hz);i<stop;i++){
      const t=i/hz-start;
      lo+=(noise()-lo)*k;bass+=(lo-bass)*k*.32;
      a[i]+=(lo-bass)*vol*Math.min(1,t/attack)*Math.exp(-t/decay);
    }
  }
  switch(name){
    case 'bird':
      note(0,1580,2370,.42,.053,.017,48);note(.144,2260,1480,.43,.093,.036,88);
      note(.354,1620,2110,.26,.046,.021,53);rub(.13,3800,.16,.085,.014);break;
    case 'cricket':
      for(let j=0;j<3;j++)for(let i=0;i<4;i++)
        note(j*.264+i*.033,3070,3330,.18,.013,.006,76);
      break;
    case 'drop':
      note(0,505,1065,.44,.049);note(.075,1100,1630,.14,.027);rub(0,3050,.54,.035);break;
    case 'creak':
      rub(0,1900,.85,.24,.089);
      for(let i=0;i<19;i++){
        const f=267+66*Math.sin(i*.245);
        note(i*.024,f,f-15,.15,.016,.004);note(i*.024,f*2.12,f*2,.086,.015);
      }
      break;
    case 'pick':
      rub(0,5210,1.16,.017);note(0,373,269,.37,.039);
      note(0,1232,1222,.29,.088);note(.002,2178,2178,.18,.054);
      rub(.057,3230,.54,.039);note(.103,886,788,.15,.019);break;
    case 'chop':
      rub(0,1340,1.77,.037);note(0,215,132,.62,.046);note(0,513,425,.26,.022);
      for(const t of [.035,.076,.089,.151])rub(t,4740,.53,.022);
      break;
    case 'essence':
      rub(0,1350,.86,.154,.044);note(0,353,397,.44,.143,.029);
      note(.069,722,794,.21,.133,.018);note(.134,1200,1186,.1,.125,.02);break;
    case 'cargo':
      rub(0,1320,1.48,.082,.012);note(0,144,92,.62,.073);
      for(const t of [.056,.112,.195]){rub(t,4460,.55,.038);note(t,705+noise()*140,563,.155,.031)}
      break;
    case 'mallet':
      rub(0,1820,1.24,.03);note(0,307,253,.6,.05);note(0,691,684,.21,.061);
      note(.01,1392,1382,.1,.033);rub(.065,790,.83,.045);break;
    case 'wheel':
      rub(0,780,1.47,.48,.112);
      for(let i=0;i<6;i++){
        const t=i*.139;
        rub(t,2150,.66,.042);note(t,165+i*4,148,.27,.061);note(t,436,412,.115,.034);
      }
      break;
    case 'bellows':
      rub(0,720,2.12,.38,.24);rub(.14,3470,.67,.22,.14);
      for(let i=0;i<9;i++)rub(.2+i*.079+noise()*.032,4830,.41,.012);
      break;
  }
  for(let i=0;i<a.length;i++)a[i]=Math.max(-.96,Math.min(.96,a[i]*Math.min(1,i/21,(a.length-1-i)/950)));
  return b;
}
globalThis.JZAmbience={make};
})();
